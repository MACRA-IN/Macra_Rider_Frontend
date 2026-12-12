import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card, EmptyState, Header, Icon, ResponsiveContainer, RouteSummary, Skeleton } from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useRealtimeLocation } from '@/hooks/useRealtimeLocation';
import {
  assignmentStatus,
  callNumber,
  initials,
  isCod,
  itemCount,
  kitchenProgress,
  ORDER_STATE,
  ordersCountLabel,
  paymentLine,
  rupees,
} from '@/services/display';
import { OrdersService } from '@/services/ordersService';
import { toPoint, useRoadRoute } from '@/services/routeService';
import { onRiderSocketReconnect, subscribeRiderSocket } from '@/services/socketClient';
import { formatRadius, getOrderZone, kitchenCoverage } from '@/services/zoneService';

const ON_THE_ROAD = ['picked_up', 'out_for_delivery', 'ongoing'];

/** Why accepting failed, in words a rider can act on. The assignment is reloaded either way. */
function acceptError(err, latest) {
  const status = String(latest?.status || '').toLowerCase();
  if (status === 'cancelled') return 'This assignment was cancelled by the kitchen.';
  if (err?.status === 403) return 'This assignment is no longer assigned to you.';
  if (err?.status === 404) return 'This assignment no longer exists.';
  if (!err?.status) return 'Could not reach Macra. Check your connection and try again.';
  return err?.message || 'Could not accept this assignment. Try again.';
}

export default function OrderDetailsScreen() {
  const router = useRouter();
  const { assignmentId } = useLocalSearchParams();
  const [assignment, setAssignment] = useState(() => OrdersService.getCachedAssignmentById(assignmentId));
  const [loading, setLoading] = useState(() => !OrdersService.getCachedAssignmentById(assignmentId));
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState('');
  const busy = useRef(false);
  const { coords } = useRealtimeLocation();

  const load = async () => {
    try {
      const data = await OrdersService.getAssignmentById(assignmentId);
      if (data) setAssignment(data);
      return data;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const offs = [
      subscribeRiderSocket('assignment:updated', (p) => (!p?.assignmentId || p.assignmentId === assignmentId) && load()),
      subscribeRiderSocket('assignment:order_ready', (p) => (!p?.assignmentId || p.assignmentId === assignmentId) && load()),
      subscribeRiderSocket('assignment:order_cancelled', () => load()),
      subscribeRiderSocket('kitchen:coverage-updated', () => load()),
      onRiderSocketReconnect(() => load()),
    ];
    return () => offs.forEach((off) => off());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId]);

  const kitchen = assignment?.kitchen || null;
  const kitchenPoint = toPoint(kitchen?.coordinates);
  const st = String(assignment?.status || '').toLowerCase();
  const onTheRoad = ON_THE_ROAD.includes(st);
  const route = useRoadRoute(coords, kitchenPoint, { enabled: Boolean(assignment) && !onTheRoad });
  const coverage = kitchenCoverage(kitchen);

  const goBack = () => (router.canGoBack?.() ? router.back() : router.replace('/orders'));

  const handlePrimary = async () => {
    if (busy.current) return;
    if (onTheRoad) {
      router.push({ pathname: '/tracking', params: { assignmentId: assignment.id } });
      return;
    }
    if (st === 'assigned') {
      busy.current = true;
      setAccepting(true);
      setError('');
      try {
        const updated = await OrdersService.acceptAssignment(assignment.id);
        if (updated) setAssignment(updated);
      } catch (err) {
        const latest = await load().catch(() => null);
        const latestStatus = String(latest?.status || '').toLowerCase();
        // Accepted already (another tap or device): carry on to the kitchen.
        if (!['accepted', 'arrived_at_kitchen'].includes(latestStatus)) {
          setError(acceptError(err, latest));
          return;
        }
      } finally {
        busy.current = false;
        setAccepting(false);
      }
    }
    router.push({ pathname: '/kitchen-pickup', params: { assignmentId: assignment.id } });
  };

  if (loading && !assignment) {
    return (
      <ResponsiveContainer header={<Header title="Order details" showBack onBack={goBack} showRefresh={false} />}>
        <View style={styles.content}>
          <Card padding="md">
            <Skeleton width="50%" height={22} />
            <Skeleton width="80%" height={14} style={{ marginTop: 10 }} />
            <Skeleton width="100%" height={40} style={{ marginTop: 16 }} />
          </Card>
          <Card padding="md" style={{ marginTop: Spacing.md }}>
            <Skeleton width="40%" height={16} />
            <Skeleton width="90%" height={14} style={{ marginTop: 10 }} />
            <Skeleton width="70%" height={14} style={{ marginTop: 8 }} />
          </Card>
        </View>
      </ResponsiveContainer>
    );
  }

  if (!assignment) {
    return (
      <ResponsiveContainer scrollable header={<Header title="Order details" showBack onBack={() => router.replace('/orders')} />}>
        <EmptyState
          icon="📋"
          title="Assignment unavailable"
          description="This assignment could not be loaded. It may have been completed or reassigned."
          actionTitle="View orders"
          onAction={() => router.replace('/orders')}
        />
      </ResponsiveContainer>
    );
  }

  const status = assignmentStatus(assignment);
  const orders = assignment.orders || [];
  const liveOrders = orders.filter((o) => !ORDER_STATE.cancelled(o));
  const primaryTitle = onTheRoad ? 'Continue to delivery' : st === 'assigned' ? 'Accept & navigate to kitchen' : 'Navigate to kitchen';

  return (
    <ResponsiveContainer
      scrollable
      header={<Header title="Order details" subtitle={kitchen?.name || undefined} showBack onBack={goBack} onRefresh={load} />}>
      <View style={styles.content}>
        {/* Kitchen */}
        <Card padding="md">
          <View style={styles.rowBetween}>
            <Text style={Typography.secondary}>{ordersCountLabel(liveOrders.length)}</Text>
            <Badge label={status.label} variant={status.variant} size="sm" />
          </View>
          <Text style={[Typography.h3, { marginTop: 6 }]}>{kitchen?.name || 'Kitchen'}</Text>
          {kitchen?.address ? (
            <View style={styles.inline}>
              <Icon name="map-pin" size={15} color={Palette.muted} />
              <Text style={[Typography.secondary, { flex: 1 }]}>{kitchen.address}</Text>
            </View>
          ) : null}

          <View style={styles.chips}>
            <Text style={styles.chip}>{kitchenProgress(assignment)}</Text>
            {assignment.pickupDeadline ? <Text style={styles.chip}>Pickup by {assignment.pickupDeadline}</Text> : null}
            {coverage ? <Text style={styles.chip}>Delivery area: {formatRadius(coverage.radiusMeters)}</Text> : null}
          </View>

          {!onTheRoad ? (
            <View style={styles.routeBox}>
              <RouteSummary route={route} origin={coords} destination={kitchenPoint} />
            </View>
          ) : null}

          {kitchen?.phone ? (
            <Button
              title="Call kitchen"
              variant="outline"
              size="sm"
              style={{ marginTop: Spacing.sm, alignSelf: 'flex-start' }}
              leftIcon={<Icon name="phone" size={15} color={Palette.ink} />}
              onPress={() => callNumber(kitchen.phone)}
            />
          ) : null}
        </Card>

        {/* Stops */}
        <Text style={[Typography.h3, styles.section]} accessibilityRole="header">
          Delivery stops ({liveOrders.length})
        </Text>
        {orders.map((o) => {
          const zone = getOrderZone(o, kitchen);
          const cancelled = ORDER_STATE.cancelled(o);
          return (
            <Card key={o.id} padding="md" style={[styles.stop, cancelled && { opacity: 0.6 }]}>
              <View style={styles.rowBetween}>
                <Text style={styles.stopSeq}>Stop {o.stopSequence}</Text>
                <View style={styles.inline}>
                  {zone?.label ? <Text style={styles.zone}>{zone.label}</Text> : null}
                  {cancelled ? <Badge label="Cancelled" variant="cancelled" size="sm" /> : null}
                </View>
              </View>
              <View style={styles.customerRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials(o.customer?.name)}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={Typography.cardTitle} numberOfLines={1}>
                    {o.customer?.name || 'Customer'}
                  </Text>
                  <Text style={Typography.caption}>{o.orderNumber}</Text>
                  {o.customer?.address ? (
                    <Text style={[Typography.secondary, { marginTop: 4 }]} numberOfLines={3}>
                      {o.customer.address}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.items}>
                {(o.items || []).map((item, idx) => (
                  <Text key={`${item.name}-${idx}`} style={Typography.body}>
                    {item.quantity} × {item.name}
                  </Text>
                ))}
              </View>

              <View style={[styles.rowBetween, styles.payRow]}>
                <Text style={Typography.caption}>
                  {[itemCount(o), o.dueTime ? `Due ${o.dueTime}` : null].filter(Boolean).join(' · ')}
                </Text>
                <Text style={[styles.pay, isCod(o) && styles.payCod]}>
                  {isCod(o) ? `Collect ${rupees(o.payment?.amountToCollect) || ''} in cash` : paymentLine(o)}
                </Text>
              </View>
              {!cancelled && (o.orderId || o.id) ? (
                <Button
                  title="Message customer"
                  variant="outline"
                  size="sm"
                  style={{ marginTop: Spacing.sm, alignSelf: 'flex-start' }}
                  leftIcon={<Icon name="chat" size={14} color={Palette.ink} />}
                  onPress={() => router.push({ pathname: '/chat', params: { orderId: o.orderId || o.id } })}
                />
              ) : null}
            </Card>
          );
        })}

        {error ? (
          <View style={styles.errorBox} accessibilityLiveRegion="assertive">
            <Icon name="alert-circle" size={18} color={Palette.redError} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {st !== 'cancelled' ? (
          <>
            <Button
              title={primaryTitle}
              size="lg"
              fullWidth
              loading={accepting}
              disabled={accepting}
              onPress={handlePrimary}
              leftIcon={<Icon name={onTheRoad ? 'route' : 'navigate'} size={17} color={Palette.white} />}
              style={{ marginTop: Spacing.md }}
            />
            <Text style={[Typography.caption, styles.hint]}>
              {onTheRoad
                ? 'Continue with your delivery stops.'
                : `Next step: reach ${kitchen?.name || 'the kitchen'} to collect the order${liveOrders.length === 1 ? '' : 's'}.`}
            </Text>
          </>
        ) : null}
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, paddingBottom: Spacing.xxl },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.sm },
  chip: { fontSize: 13, color: '#3F3F46', backgroundColor: Palette.surface, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, overflow: 'hidden' },
  routeBox: { marginTop: Spacing.md, paddingTop: Spacing.sm, borderTopWidth: 1, borderTopColor: Palette.divider },
  section: { marginTop: Spacing.xl, marginBottom: Spacing.sm },
  stop: { marginBottom: Spacing.sm },
  stopSeq: { fontSize: 13, fontWeight: '600', color: Palette.actionPressed },
  zone: { fontSize: 12, fontWeight: '500', color: '#3F3F46', backgroundColor: Palette.surface, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  customerRow: { flexDirection: 'row', gap: 12, marginTop: Spacing.sm },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: Palette.blush, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, fontWeight: '600', color: Palette.actionPressed },
  items: { marginTop: Spacing.sm, paddingTop: Spacing.sm, borderTopWidth: 1, borderTopColor: Palette.divider, gap: 2 },
  payRow: { marginTop: Spacing.sm },
  pay: { fontSize: 14, fontWeight: '600', color: Palette.muted },
  payCod: { color: Palette.actionPressed },
  errorBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: Palette.redBg, borderColor: Palette.errorBorder, borderWidth: 1, borderRadius: Radius.md, padding: 12, marginTop: Spacing.md },
  errorText: { flex: 1, fontSize: 14, color: Palette.redError },
  hint: { textAlign: 'center', marginTop: Spacing.sm },
});
