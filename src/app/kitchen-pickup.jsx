import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import {
  Badge,
  Button,
  Card,
  Checkbox,
  DeliveryMap,
  EmptyState,
  Header,
  Icon,
  KitchenMapLink,
  ResponsiveContainer,
  RouteSummary,
  Skeleton,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useLocationStatus } from '@/hooks/useLocationStatus';
import { itemCount, kitchenProgress, openDirections, ORDER_STATE, paymentLine } from '@/services/display';
import { OrdersService } from '@/services/ordersService';
import { formatDistance, straightLineMeters, toPoint, useRoadRoute } from '@/services/routeService';
import { onRiderSocketReconnect, subscribeRiderSocket } from '@/services/socketClient';
import { kitchenCoverage } from '@/services/zoneService';

const ARRIVED_OR_LATER = ['arrived_at_kitchen', 'picked_up', 'out_for_delivery', 'ongoing'];
const ON_THE_ROAD = ['picked_up', 'out_for_delivery', 'ongoing'];
// Only a hint before confirming arrival; the kitchen's delivery radius plays no part in this.
const FAR_FROM_KITCHEN_METERS = 300;

export default function KitchenPickupScreen() {
  const router = useRouter();
  const { assignmentId } = useLocalSearchParams();
  const [assignment, setAssignment] = useState(() => OrdersService.getCachedAssignmentById(assignmentId));
  const [loading, setLoading] = useState(() => !OrdersService.getCachedAssignmentById(assignmentId));
  const [arriving, setArriving] = useState(false);
  const [confirmFar, setConfirmFar] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const togglingRef = useRef(new Set());

  const location = useLocationStatus();
  const { coords } = location;

  const st = String(assignment?.status || '').toLowerCase();
  const hasArrived = ARRIVED_OR_LATER.includes(st);
  const kitchen = assignment?.kitchen || null;
  const kitchenPoint = toPoint(kitchen?.coordinates);
  const coverage = kitchenCoverage(kitchen);
  // Hooks run on every render, before any early return.
  const route = useRoadRoute(coords, kitchenPoint, { enabled: Boolean(assignment) && !hasArrived });

  const load = async () => {
    try {
      const data = await OrdersService.getAssignmentById(assignmentId);
      if (data) {
        setAssignment(data);
        if (ON_THE_ROAD.includes(String(data.status || '').toLowerCase())) {
          router.replace({
            pathname: '/tracking',
            params: { assignmentId: data.id, orderId: data.orders?.find((o) => o.bagChecked)?.id || data.orders?.[0]?.id },
          });
        }
      }
      return data;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const matches = (p) => !p?.assignmentId || p.assignmentId === assignmentId;
    const offs = [
      subscribeRiderSocket('assignment:order_ready', (p) => matches(p) && load()),
      subscribeRiderSocket('assignment:updated', (p) => matches(p) && load()),
      subscribeRiderSocket('assignment:order_cancelled', (p) => matches(p) && load()),
      subscribeRiderSocket('kitchen:coverage-updated', () => load()),
      onRiderSocketReconnect(() => load()),
    ];
    return () => offs.forEach((off) => off());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId]);

  // Fallback refresh every 10 s while any order is still being prepared.
  const stillPreparing = (assignment?.orders || []).some((o) => !ORDER_STATE.ready(o) && !ORDER_STATE.cancelled(o) && !ORDER_STATE.pickedUp(o));
  useEffect(() => {
    if (!stillPreparing) return undefined;
    const id = setInterval(load, 10000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stillPreparing, assignmentId]);

  const goBack = () => (router.canGoBack?.() ? router.back() : router.replace('/orders'));

  const distanceToKitchen = coords && kitchenPoint ? straightLineMeters(coords, kitchenPoint) : null;

  const markArrived = async () => {
    if (busy.current) return;
    if (!confirmFar && location.isFresh && distanceToKitchen != null && distanceToKitchen > FAR_FROM_KITCHEN_METERS) {
      setConfirmFar(true);
      return;
    }
    busy.current = true;
    setArriving(true);
    setError('');
    try {
      if (st === 'assigned') await OrdersService.acceptAssignment(assignment.id);
      const updated = await OrdersService.markArrivedAtKitchen(assignment.id);
      if (updated) setAssignment(updated);
      setConfirmFar(false);
    } catch (e) {
      setError(e?.status ? e.message || 'Could not confirm your arrival.' : 'Could not reach Macra. Check your connection and try again.');
      load();
    } finally {
      busy.current = false;
      setArriving(false);
    }
  };

  const toggleOrder = (order) => {
    if (!ORDER_STATE.ready(order)) return;
    if (!togglingRef.current) togglingRef.current = new Set();
    if (togglingRef.current.has(order.id)) return;
    togglingRef.current.add(order.id);
    setError('');
    const previousChecked = Boolean(order.bagChecked);
    setAssignment((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === order.id ? { ...o, bagChecked: !previousChecked } : o)),
    }));
    OrdersService.toggleOrderBagCheck(assignment.id, order.id)
      .catch((err) => {
        // Immediately revert optimistic state so checkbox never looks out of sync.
        setAssignment((prev) => ({
          ...prev,
          orders: prev.orders.map((o) => (o.id === order.id ? { ...o, bagChecked: previousChecked } : o)),
        }));
        setError(
          err?.status === 409
            ? 'This order is no longer ready for bag-check. Refreshing latest status…'
            : err?.message || 'Could not select this order. Try again.'
        );
        load();
      })
      .finally(() => {
        togglingRef.current.delete(order.id);
      });
  };

  const confirmPickup = async () => {
    if (busy.current) return;
    const ids = (assignment.orders || []).filter((o) => o.bagChecked && ORDER_STATE.ready(o)).map((o) => o.id);
    if (!ids.length) {
      setError('Select at least one ready order to collect.');
      return;
    }
    busy.current = true;
    setSubmitting(true);
    setError('');
    const result = await OrdersService.confirmKitchenPickup(assignment.id, ids);
    busy.current = false;
    setSubmitting(false);
    if (result.success) {
      const first = result.assignment?.orders?.find((o) => ids.includes(o.id)) || assignment.orders[0];
      router.replace({ pathname: '/tracking', params: { assignmentId: assignment.id, orderId: first.id } });
    } else {
      setError(result.error);
      load();
    }
  };

  if (loading && !assignment) {
    return (
      <ResponsiveContainer header={<Header title="To the kitchen" showBack onBack={goBack} showRefresh={false} />}>
        <View style={styles.content}>
          <Skeleton width="100%" height={260} borderRadius={16} />
          <Card padding="md" style={{ marginTop: Spacing.md }}>
            <Skeleton width="55%" height={18} />
            <Skeleton width="85%" height={14} style={{ marginTop: 10 }} />
          </Card>
        </View>
      </ResponsiveContainer>
    );
  }

  if (!assignment) {
    return (
      <ResponsiveContainer scrollable header={<Header title="To the kitchen" showBack onBack={() => router.replace('/orders')} />}>
        <EmptyState
          icon="📦"
          title="Assignment not found"
          description="This assignment could not be loaded or is no longer active."
          actionTitle="View orders"
          onAction={() => router.replace('/orders')}
        />
      </ResponsiveContainer>
    );
  }

  const orders = assignment.orders || [];
  const readyOrders = orders.filter(ORDER_STATE.ready);
  const selected = readyOrders.filter((o) => o.bagChecked);
  const progress = kitchenProgress(assignment);

  if (!hasArrived) {
    return (
      <ResponsiveContainer
        scrollable
        header={
          <Header
            title="To the kitchen"
            subtitle={[kitchen?.name, progress].filter(Boolean).join(' · ')}
            showBack
            onBack={goBack}
            onRefresh={load}
          />
        }>
        <View style={styles.content}>
          <DeliveryMap
            title={`Route to ${kitchen?.name || 'kitchen'}`}
            rider={coords}
            kitchen={kitchen ? { coordinates: kitchen.coordinates, name: kitchen.name } : null}
            coverage={coverage}
            route={route}
            height={300}
            statusLabel={location.status.label}
            statusTone={location.status.tone}
            fitTo="route"
          />

          <Card padding="md" style={{ marginTop: Spacing.md }}>
            <View style={styles.kitchenTop}>
              <View style={styles.kitchenIcon}>
                <Icon name="store" size={20} color={Palette.actionPressed} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={Typography.cardTitle}>{kitchen?.name || 'Kitchen'}</Text>
                <KitchenMapLink kitchen={kitchen} origin={coords} />
              </View>
              <Badge label={progress} variant={readyOrders.length ? 'ready' : 'preparing'} size="sm" />
            </View>
            <View style={styles.divider} />
            <RouteSummary route={route} origin={coords} destination={kitchenPoint} />
          </Card>

          {error ? <ErrorBox text={error} /> : null}

          {confirmFar ? (
            <View style={styles.warnBox} accessibilityLiveRegion="polite">
              <Icon name="info" size={18} color={Palette.warning} />
              <Text style={styles.warnText}>
                Your location shows you about {formatDistance(distanceToKitchen)} from the kitchen. If you are at the kitchen, confirm
                again.
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            {kitchenPoint ? (
              <Button
                title="Navigate to kitchen"
                variant="outline"
                size="lg"
                fullWidth
                onPress={() => openDirections(kitchenPoint, coords)}
                leftIcon={<Icon name="map" size={18} color={Palette.ink} />}
                accessibilityHint="Opens Google Maps"
              />
            ) : null}
            <Button
              title={confirmFar ? 'Yes, I’m at the kitchen' : 'I’ve arrived at kitchen'}
              size="lg"
              fullWidth
              loading={arriving}
              disabled={arriving}
              onPress={markArrived}
              leftIcon={<Icon name="check" size={18} color={Palette.white} />}
            />
          </View>
          <Text style={[Typography.caption, styles.hint]}>
            You can arrive before the food is ready. Pickup unlocks when the kitchen marks each order ready.
          </Text>
        </View>
      </ResponsiveContainer>
    );
  }

  // At the kitchen: pick up ready orders. The backend refuses any order the kitchen has not marked ready.
  return (
    <ResponsiveContainer
      scrollable
      header={
        <Header
          title="Collect orders"
          subtitle={`${kitchen?.name || 'Kitchen'} · ${readyOrders.length} of ${orders.filter((o) => !ORDER_STATE.cancelled(o)).length} ready`}
          showBack
          onBack={goBack}
          onRefresh={load}
        />
      }>
      <View style={styles.content}>
        {error ? <ErrorBox text={error} /> : null}

        {orders.map((o) => {
          const ready = ORDER_STATE.ready(o);
          const cancelled = ORDER_STATE.cancelled(o);
          return (
            <Card key={o.id} padding="md" style={[styles.orderCard, o.bagChecked && ready && styles.orderSelected]}>
              <View style={styles.rowBetween}>
                <Text style={Typography.label}>{o.orderNumber}</Text>
                <Badge
                  label={cancelled ? 'Cancelled' : ready ? 'Ready' : 'Preparing'}
                  variant={cancelled ? 'cancelled' : ready ? 'ready' : 'preparing'}
                  size="sm"
                />
              </View>
              <Text style={[Typography.secondary, { marginTop: 2 }]}>
                {[o.customer?.name, itemCount(o), paymentLine(o)].filter(Boolean).join(' · ')}
              </Text>
              <View style={styles.items}>
                {(o.items || []).map((item, idx) => (
                  <Text key={`${item.name}-${idx}`} style={Typography.body}>
                    {item.quantity} × {item.name}
                  </Text>
                ))}
              </View>
              {cancelled ? (
                <Text style={[Typography.caption, { marginTop: 6 }]}>This order was cancelled. Do not collect it.</Text>
              ) : ready ? (
                <Checkbox
                  checked={Boolean(o.bagChecked)}
                  disabled={submitting}
                  onChange={() => toggleOrder(o)}
                  label="Collected this bag"
                  style={{ marginTop: 6 }}
                />
              ) : (
                <Text style={[Typography.caption, { marginTop: 6 }]}>The kitchen is preparing this order. It unlocks when it is marked ready.</Text>
              )}
            </Card>
          );
        })}

        <Button
          title={
            readyOrders.length === 0
              ? 'Waiting for the kitchen'
              : selected.length === 0
                ? 'Select the bags you collected'
                : `Confirm pickup · ${selected.length} ${selected.length === 1 ? 'order' : 'orders'}`
          }
          size="lg"
          fullWidth
          disabled={selected.length === 0 || submitting}
          loading={submitting}
          onPress={confirmPickup}
          style={{ marginTop: Spacing.md }}
        />
        <Text style={[Typography.caption, styles.hint]}>
          {readyOrders.length === 0
            ? 'This screen updates automatically when an order is ready.'
            : 'Check each bag against the order before you confirm.'}
        </Text>
      </View>
    </ResponsiveContainer>
  );
}

function ErrorBox({ text }) {
  return (
    <View style={styles.errorBox} accessibilityLiveRegion="assertive">
      <Icon name="alert-circle" size={18} color={Palette.redError} />
      <Text style={styles.errorText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, paddingBottom: 72 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  kitchenTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  kitchenIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: Palette.blush, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, backgroundColor: Palette.divider, marginVertical: Spacing.sm },
  actions: { gap: Spacing.sm, marginTop: Spacing.md },
  hint: { textAlign: 'center', marginTop: Spacing.sm },
  orderCard: { marginBottom: Spacing.sm },
  orderSelected: { borderColor: Palette.action },
  items: { marginTop: Spacing.sm, paddingTop: Spacing.sm, borderTopWidth: 1, borderTopColor: Palette.divider, gap: 2 },
  errorBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: Palette.redBg, borderColor: Palette.errorBorder, borderWidth: 1, borderRadius: Radius.md, padding: 12, marginVertical: Spacing.sm },
  errorText: { flex: 1, fontSize: 14, color: Palette.redError },
  warnBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: Palette.warningBg, borderColor: Palette.warningBorder, borderWidth: 1, borderRadius: Radius.md, padding: 12, marginTop: Spacing.md },
  warnText: { flex: 1, fontSize: 14, color: '#78350F' },
});

