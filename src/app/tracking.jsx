import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DeliverySuccessView } from '@/components/DeliverySuccessView';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  DeliveryCodeInput,
  DeliveryMap,
  EmptyState,
  Header,
  Icon,
  ResponsiveContainer,
  RouteSummary,
  Skeleton,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useLocationStatus } from '@/hooks/useLocationStatus';
import { useWakeLock } from '@/hooks/useWakeLock';
import { clearApiCache } from '@/services/apiClient';
import { callNumber, isCod, itemCount, openDirections, ORDER_STATE, paymentLine, rupees } from '@/services/display';
import { NotificationService } from '@/services/notificationService';
import { OrdersService } from '@/services/ordersService';
import { toPoint, useRoadRoute } from '@/services/routeService';
import { onRiderSocketReconnect, subscribeRiderSocket } from '@/services/socketClient';
import { getOrderZone, kitchenCoverage } from '@/services/zoneService';

// The backend issues 4-digit delivery codes (macra-server deliveryCodeFor).
const CODE_LENGTH = 4;

const firstActive = (orders) => (orders || []).find((o) => !ORDER_STATE.delivered(o) && !ORDER_STATE.cancelled(o));

export default function TrackingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const assignmentId = params.assignmentId;

  const [assignment, setAssignment] = useState(() => OrdersService.getCachedAssignmentById(assignmentId));
  const [selectedId, setSelectedId] = useState(() => {
    const cached = OrdersService.getCachedAssignmentById(assignmentId);
    const byParam = cached?.orders?.find((o) => o.id === params.orderId || o.orderNumber === params.orderId);
    return byParam?.id || firstActive(cached?.orders)?.id || cached?.orders?.[0]?.id || null;
  });
  const [loading, setLoading] = useState(() => !OrdersService.getCachedAssignmentById(assignmentId));
  const [sheetOpen, setSheetOpen] = useState(false);
  // Bumped on every opening so the sheet remounts clean: no remembered code, cash box unticked.
  const [sheetKey, setSheetKey] = useState(0);
  const [arriving, setArriving] = useState(false);
  const [success, setSuccess] = useState(null);
  useWakeLock(Boolean(assignment));

  const location = useLocationStatus();
  const { coords } = location;

  const load = async () => {
    try {
      const data = await OrdersService.getAssignmentById(assignmentId);
      if (data) {
        setAssignment(data);
        setSelectedId((current) => {
          if (current && data.orders?.some((o) => o.id === current)) return current;
          const byParam = data.orders?.find((o) => o.id === params.orderId || o.orderNumber === params.orderId);
          return byParam?.id || firstActive(data.orders)?.id || data.orders?.[0]?.id || null;
        });
      }
      return data;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const offs = [
      subscribeRiderSocket('assignment:updated', (p) => (!p?.assignmentId || p.assignmentId === assignmentId) && load()),
      subscribeRiderSocket('assignment:order_cancelled', () => load()),
      subscribeRiderSocket('kitchen:coverage-updated', () => load()),
      onRiderSocketReconnect(() => load()),
    ];
    return () => offs.forEach((off) => off());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId, params.orderId]);

  const orders = assignment?.orders || [];
  const order = orders.find((o) => o.id === selectedId) || firstActive(orders) || orders[0] || null;
  const customerPoint = toPoint(order?.customer?.coordinates);
  const delivered = ORDER_STATE.delivered(order);
  const route = useRoadRoute(coords, customerPoint, { enabled: Boolean(order) && !delivered });
  const kitchen = assignment?.kitchen || null;
  const coverage = kitchenCoverage(kitchen);

  const liveOrders = orders.filter((o) => !ORDER_STATE.cancelled(o));
  const remaining = liveOrders.filter((o) => !ORDER_STATE.delivered(o));
  const nextOrder = remaining.find((o) => o.id !== order?.id) || null;
  const zone = getOrderZone(order, kitchen);

  const goBack = () => (router.canGoBack?.() ? router.back() : router.replace('/orders'));

  const arriveAtDoor = async () => {
    if (arriving) return;
    setArriving(true);
    try {
      // Records the doorstep time; the delivery itself is validated when the code is submitted.
      await OrdersService.setArrivedAtDoorstep(assignment.id, order.id);
    } catch {
      // Not fatal: completing the handover is checked on its own by the server.
    } finally {
      setArriving(false);
      setSheetKey((k) => k + 1);
      setSheetOpen(true);
    }
  };

  const onDelivered = (result) => {
    setSheetOpen(false);
    clearApiCache();
    if (result.assignment) setAssignment(result.assignment);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('macra:rider-refresh'));
    }
    NotificationService.notifyDeliveryHandover(order.orderNumber, order.customer?.name || 'Customer').catch(() => {});
    setSuccess({ deliveredOrder: result.order, isBatchComplete: result.isBatchComplete });
  };

  const afterSuccess = () => {
    const done = success?.isBatchComplete;
    const next = !done ? firstActive(assignment?.orders) : null;
    if (!done && next) {
      setSuccess(null);
      setSelectedId(next.id);
      return;
    }
    clearApiCache();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('macra:rider-refresh'));
    }
    router.replace('/');
  };

  if (loading && !assignment) {
    return (
      <ResponsiveContainer header={<Header title="On your way" showBack onBack={goBack} showRefresh={false} />}>
        <View style={styles.content}>
          <Skeleton width="100%" height={260} borderRadius={16} />
          <Card padding="md" style={{ marginTop: Spacing.md }}>
            <Skeleton width="50%" height={18} />
            <Skeleton width="90%" height={14} style={{ marginTop: 10 }} />
            <Skeleton width="100%" height={48} style={{ marginTop: 16 }} />
          </Card>
        </View>
      </ResponsiveContainer>
    );
  }

  if (!assignment || !order) {
    return (
      <ResponsiveContainer scrollable header={<Header title="Route" showBack onBack={() => router.replace('/orders')} onRefresh={load} />}>
        <EmptyState
          icon="🧭"
          title="No active route"
          description="Accept an assignment and collect the orders from the kitchen to see your delivery route here."
          actionTitle="View orders"
          onAction={() => router.replace('/orders')}
        />
      </ResponsiveContainer>
    );
  }

  if (success) {
    return <DeliverySuccessView assignment={assignment} successCelebration={success} onContinue={afterSuccess} />;
  }

  return (
    <ResponsiveContainer
      scrollable
      header={
        <Header
          title="On your way"
          subtitle={`Stop ${order.stopSequence} of ${liveOrders.length} · ${remaining.length} ${remaining.length === 1 ? 'delivery' : 'deliveries'} left`}
          showBack
          onBack={goBack}
          onRefresh={load}
        />
      }>
      <View style={styles.content}>
        {Platform.OS === 'web' && !delivered ? (
          <View style={styles.webTrackingNotice}>
            <Icon name="info" size={14} color={Palette.warning} />
            <Text style={styles.webTrackingNoticeText}>Keep this app open for live tracking</Text>
          </View>
        ) : null}
        {liveOrders.length > 1 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stopTabs}
            accessibilityRole="tablist">
            {liveOrders.map((o) => {
              const selected = o.id === order.id;
              const done = ORDER_STATE.delivered(o);
              return (
                <Pressable
                  key={o.id}
                  onPress={() => setSelectedId(o.id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Stop ${o.stopSequence}, ${o.customer?.name || 'customer'}${done ? ', delivered' : ''}`}
                  style={[styles.stopTab, { minWidth: 112, minHeight: 44 }, selected && styles.stopTabOn]}>
                  <Text style={[styles.stopTabTitle, selected && { color: Palette.actionPressed }]}>Stop {o.stopSequence}</Text>
                  <Text style={Typography.caption} numberOfLines={1}>
                    {done ? 'Delivered' : o.customer?.name || o.orderNumber}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        <DeliveryMap
          title={`Route to ${order.customer?.name || 'customer'}`}
          rider={coords}
          kitchen={kitchen ? { coordinates: kitchen.coordinates, name: kitchen.name } : null}
          customer={customerPoint ? { coordinates: customerPoint, label: order.customer?.name } : null}
          coverage={coverage}
          route={delivered ? null : route}
          height={260}
          statusLabel={location.status.label}
          statusTone={location.status.tone}
          fitTo="route"
        />

        <Card padding="md" style={{ marginTop: Spacing.md }}>
          <View style={styles.rowBetween}>
            <Text style={Typography.caption}>
              {[order.orderNumber, zone?.label].filter(Boolean).join(' · ')}
            </Text>
            <Badge label={delivered ? 'Delivered' : 'Out for delivery'} variant={delivered ? 'delivered' : 'ongoing'} size="sm" />
          </View>
          <Text style={[Typography.h3, { marginTop: 4 }]}>{order.customer?.name || 'Customer'}</Text>
          {order.customer?.address ? <Text style={[Typography.secondary, { marginTop: 2 }]}>{order.customer.address}</Text> : null}
          <Text style={[styles.payLine, isCod(order) && styles.payCod]}>
            {isCod(order) ? `Collect ${rupees(order.payment?.amountToCollect) || ''} in cash` : paymentLine(order)}
          </Text>

          {!delivered ? (
            <View style={styles.routeBox}>
              <RouteSummary route={route} origin={coords} destination={customerPoint} />
            </View>
          ) : null}

          <View style={styles.contactRow}>
            <Button
              title="Message"
              variant="outline"
              size="sm"
              style={{ flex: 1 }}
              leftIcon={<Icon name="chat" size={16} color={Palette.ink} />}
              onPress={() => router.push({ pathname: '/chat', params: { orderId: order.id } })}
            />
            {order.customer?.phone ? (
              <Button
                title="Call"
                variant="outline"
                size="sm"
                style={{ flex: 1 }}
                leftIcon={<Icon name="phone" size={16} color={Palette.ink} />}
                onPress={() => callNumber(order.customer.phone)}
                accessibilityLabel={`Call ${order.customer?.name || 'customer'}`}
              />
            ) : null}
          </View>
        </Card>

        {!delivered ? (
          <View style={styles.actions}>
            {customerPoint ? (
              <Button
                title="Navigate to customer"
                variant="outline"
                size="lg"
                fullWidth
                leftIcon={<Icon name="map" size={18} color={Palette.ink} />}
                onPress={() => openDirections(customerPoint, coords)}
                accessibilityHint="Opens Google Maps"
              />
            ) : null}
            <Button
              title="I’ve arrived at the doorstep"
              size="lg"
              fullWidth
              loading={arriving}
              disabled={arriving}
              leftIcon={<Icon name="check" size={18} color={Palette.white} />}
              onPress={arriveAtDoor}
            />
          </View>
        ) : null}

        {nextOrder ? (
          <Pressable
            onPress={() => setSelectedId(nextOrder.id)}
            accessibilityRole="button"
            accessibilityLabel={`Next stop: ${nextOrder.customer?.name || nextOrder.orderNumber}`}
            style={({ pressed }) => [styles.nextStop, pressed && { backgroundColor: Palette.surface }]}>
            <View style={styles.nextSeq}>
              <Text style={styles.nextSeqText}>{nextOrder.stopSequence}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={Typography.label} numberOfLines={1}>
                Next: {nextOrder.customer?.name || 'Customer'}
              </Text>
              <Text style={Typography.caption} numberOfLines={1}>
                {[nextOrder.orderNumber, nextOrder.dueTime ? `Due ${nextOrder.dueTime}` : null].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <Icon name="chevron-right" size={18} color={Palette.muted} />
          </Pressable>
        ) : null}
      </View>

      <HandoverSheet
        key={`${order.id}-${sheetKey}`}
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        assignment={assignment}
        order={order}
        stopCount={liveOrders.length}
        isLastStop={!nextOrder}
        onDelivered={onDelivered}
      />
    </ResponsiveContainer>
  );
}

/** Bottom sheet: order summary, delivery code from the customer, cash confirmation for COD, complete. */
function HandoverSheet({ visible, onClose, assignment, order, stopCount, isLastStop, onDelivered }) {
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState('');
  const [cashCollected, setCashCollected] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  const cod = isCod(order);
  const amount = rupees(order?.payment?.amountToCollect);

  if (!order) return null;
  const pickedUp = ORDER_STATE.pickedUp(order);
  const canSubmit = code.length === CODE_LENGTH && (!cod || cashCollected) && !submitting;

  const submit = async () => {
    if (busy.current || !canSubmit) return;
    busy.current = true;
    setSubmitting(true);
    setError('');
    const result = await OrdersService.completeHandoverDelivery(
      assignment.id,
      order.id,
      code,
      cod ? { cashCollectedAmount: order.payment.amountToCollect } : {}
    );
    busy.current = false;
    setSubmitting(false);
    if (result.success) onDelivered(result);
    else {
      setError(result.error || 'Could not complete the delivery. Try again.');
      setCode('');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close handover" accessibilityRole="button" />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetWrap}>
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]} accessibilityViewIsModal>
            <View style={styles.grabber} />
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={Typography.h3} accessibilityRole="header">
                  Handover to customer
                </Text>
                <Text style={Typography.secondary}>
                  Stop {order.stopSequence} of {stopCount}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={({ pressed }) => [styles.closeBtn, pressed && { backgroundColor: Palette.surface }]}>
                <Icon name="x" size={20} color={Palette.ink} />
              </Pressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: Spacing.sm }}>
              <View style={styles.summary}>
                <View style={styles.rowBetween}>
                  <Text style={Typography.label}>{order.orderNumber}</Text>
                  {pickedUp ? <Badge label="Picked up" variant="verified" size="sm" /> : null}
                </View>
                <Text style={[Typography.cardTitle, { marginTop: 4 }]}>{order.customer?.name || 'Customer'}</Text>
                {order.customer?.address ? <Text style={Typography.secondary}>{order.customer.address}</Text> : null}
                <View style={styles.items}>
                  {(order.items || []).map((item, idx) => (
                    <Text key={`${item.name}-${idx}`} style={Typography.body}>
                      {item.quantity} × {item.name}
                    </Text>
                  ))}
                </View>
                <Text style={Typography.caption}>
                  {itemCount(order)} · {paymentLine(order)}
                </Text>
              </View>

              {pickedUp ? (
                <View style={styles.verified}>
                  <Icon name="check-circle" size={18} color={Palette.success} />
                  <Text style={styles.verifiedText}>
                    Collected from {assignment?.kitchen?.name || 'the kitchen'}. Ready for handover.
                  </Text>
                </View>
              ) : null}

              <View style={{ marginTop: Spacing.md }}>
                <DeliveryCodeInput
                  value={code}
                  onChange={(v) => {
                    setCode(v);
                    if (error) setError('');
                  }}
                  length={CODE_LENGTH}
                  invalid={Boolean(error)}
                  disabled={submitting}
                  errorId="handover-error"
                  hintId="handover-hint"
                />
                <Text nativeID="handover-hint" style={[Typography.caption, { marginTop: 8 }]}>
                  Ask the customer for the code shown in their order tracking.
                </Text>
              </View>

              {cod ? (
                <Checkbox
                  checked={cashCollected}
                  onChange={(v) => {
                    setCashCollected(v);
                    if (error) setError('');
                  }}
                  disabled={submitting}
                  label={`I have collected ${amount || 'the cash amount'} in cash from the customer.`}
                  style={{ marginTop: Spacing.sm }}
                />
              ) : null}

              {error ? (
                <View nativeID="handover-error" style={styles.errorBox} accessibilityLiveRegion="assertive">
                  <Icon name="alert-circle" size={18} color={Palette.redError} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}
            </ScrollView>

            <Button
              title="Handover & complete delivery"
              size="lg"
              fullWidth
              loading={submitting}
              disabled={!canSubmit}
              onPress={submit}
              accessibilityHint={
                !canSubmit && !submitting
                  ? cod && !cashCollected
                    ? 'Enter the code and confirm the cash first'
                    : 'Enter the 4-digit code first'
                  : undefined
              }
            />
            <Text style={[Typography.caption, styles.hint]}>
              {isLastStop ? 'This is the last delivery in this assignment.' : 'The next stop opens after this delivery.'}
            </Text>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs, paddingBottom: 112 },
  webTrackingNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Palette.warningBg,
    borderWidth: 1,
    borderColor: Palette.warningBorder,
  },
  webTrackingNoticeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Palette.warning,
    flex: 1,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stopTabs: { flexDirection: 'row', gap: Spacing.xs, marginBottom: Spacing.sm },
  stopTab: { minHeight: 52, minWidth: 120, borderWidth: 1, borderColor: Palette.line, backgroundColor: Palette.white, borderRadius: Radius.md, padding: 10 },
  stopTabOn: { borderColor: Palette.action, backgroundColor: Palette.blush },
  stopTabTitle: { fontSize: 13, fontWeight: '600', color: Palette.ink },
  payLine: { marginTop: Spacing.sm, fontSize: 14, fontWeight: '600', color: Palette.muted },
  payCod: { color: Palette.actionPressed },
  routeBox: { marginTop: Spacing.md, paddingTop: Spacing.sm, borderTopWidth: 1, borderTopColor: Palette.divider },
  contactRow: { flexDirection: 'row', gap: Spacing.xs, marginTop: Spacing.md },
  actions: { gap: Spacing.sm, marginTop: Spacing.md },
  nextStop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.line,
    backgroundColor: Palette.white,
  },
  nextSeq: { width: 32, height: 32, borderRadius: 16, backgroundColor: Palette.surface, alignItems: 'center', justifyContent: 'center' },
  nextSeqText: { fontSize: 14, fontWeight: '600', color: Palette.ink },
  overlay: { flex: 1, backgroundColor: 'rgba(24, 24, 27, 0.4)', justifyContent: 'flex-end' },
  sheetWrap: { width: '100%', maxWidth: 520, alignSelf: 'center', maxHeight: '92%' },
  sheet: {
    backgroundColor: Palette.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    maxHeight: '100%',
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: Palette.line, marginBottom: Spacing.sm },
  sheetHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: Spacing.sm },
  closeBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginTop: -6, marginRight: -8 },
  summary: { borderWidth: 1, borderColor: Palette.line, borderRadius: Radius.lg, padding: Spacing.md },
  items: { marginVertical: Spacing.sm, paddingTop: Spacing.sm, borderTopWidth: 1, borderTopColor: Palette.divider, gap: 2 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: Spacing.sm, backgroundColor: Palette.successBg, borderRadius: Radius.md, paddingVertical: 10, paddingHorizontal: 12 },
  verifiedText: { flex: 1, fontSize: 13, color: Palette.success, fontWeight: '500' },
  errorBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: Palette.redBg, borderColor: Palette.errorBorder, borderWidth: 1, borderRadius: Radius.md, padding: 12, marginTop: Spacing.sm },
  errorText: { flex: 1, fontSize: 14, color: Palette.redError },
  hint: { textAlign: 'center', marginTop: Spacing.sm },
});
