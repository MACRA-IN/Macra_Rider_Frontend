import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  Badge,
  Button,
  Card,
  EmptyState,
  Header,
  Icon,
  LoadingIndicator,
  MapView,
  ResponsiveContainer,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { NotificationService } from '@/services/notificationService';
import { OrdersService } from '@/services/ordersService';
import { onRiderSocketReconnect, subscribeRiderSocket } from '@/services/socketClient';
import { getOrderZone } from '@/services/zoneService';
import { useRoadRoute } from '@/services/routeService';
import { useRealtimeLocation } from '@/hooks/useRealtimeLocation';

const isOrderReady = (ord) => String(ord?.status || '').toLowerCase() === 'ready';
const isOrderCancelled = (ord) => String(ord?.status || '').toLowerCase() === 'cancelled';

export default function KitchenPickupScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const targetId = params.assignmentId;
  const ARRIVED_OR_LATER = ['arrived_at_kitchen', 'picked_up', 'out_for_delivery', 'ongoing'];
  const ONGOING_STATUSES = ['picked_up', 'out_for_delivery', 'ongoing'];

  const [assignment, setAssignment] = useState(() => OrdersService.getCachedAssignmentById(targetId));
  const [hasArrived, setHasArrived] = useState(() => {
    const cached = OrdersService.getCachedAssignmentById(targetId);
    return ARRIVED_OR_LATER.includes(String(cached?.status || '').toLowerCase());
  });
  const [loading, setLoading] = useState(() => !OrdersService.getCachedAssignmentById(targetId));
  const [arriving, setArriving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const { coords, accuracy, isLive, isBackground, getDistanceTo, getEtaTo, network, suburb, city, address, displayAddress } =
    useRealtimeLocation();

  useEffect(() => {
    loadAssignment();
  }, [params.assignmentId]);

  // Real-time Kitchen -> Rider sync (with reconnect recovery & 10s fallback while orders prepare).
  useEffect(() => {
    const syncIfMatch = (payload) => {
      if (!payload?.assignmentId || !assignment?.id || payload.assignmentId === assignment.id) {
        loadAssignment();
      }
    };
    const unsubReady = subscribeRiderSocket('assignment:order_ready', syncIfMatch);
    const unsubUpdate = subscribeRiderSocket('assignment:updated', syncIfMatch);
    const unsubCancel = subscribeRiderSocket('assignment:order_cancelled', syncIfMatch);
    const unsubReconn = onRiderSocketReconnect(() => loadAssignment());
    return () => {
      unsubReady();
      unsubUpdate();
      unsubCancel();
      unsubReconn();
    };
  }, [assignment?.id, params.assignmentId]);

  useEffect(() => {
    if (!assignment) return undefined;
    const allReadyOrCancelled = (assignment.orders || []).every((o) => isOrderReady(o) || isOrderCancelled(o));
    if (allReadyOrCancelled) return undefined;
    const timer = setInterval(() => {
      loadAssignment();
    }, 10000);
    return () => clearInterval(timer);
  }, [assignment?.id, assignment?.orders]);

  const loadAssignment = async () => {
    if (!assignment) {
      setLoading(true);
    }
    try {
      const data = await OrdersService.getAssignmentById(targetId);
      if (data) {
        setAssignment(data);
        const st = String(data.status || '').toLowerCase();
        if (ARRIVED_OR_LATER.includes(st)) {
          setHasArrived(true);
        }
        if (ONGOING_STATUSES.includes(st)) {
          router.replace({
            pathname: '/tracking',
            params: {
              assignmentId: data.id,
              orderId: data.orders?.find((o) => o.bagChecked)?.id || data.orders?.[0]?.id,
            },
          });
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const kitchenToUse = useMemo(() => {
    return assignment?.kitchen || null;
  }, [assignment]);

  const handleToggleCheck = (orderId) => {
    if (!assignment) return;
    const target = (assignment.orders || []).find((o) => o.id === orderId);
    if (!target || !isOrderReady(target)) {
      setErrorMessage('The kitchen is preparing this order. Pickup will become available once the chef marks it ready.');
      return;
    }
    setErrorMessage('');
    const nextChecked = !target.bagChecked;
    // Optimistic toggle while backend enforces READY_FOR_PICKUP state
    setAssignment((prev) => {
      if (!prev || !prev.orders) return prev;
      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, bagChecked: nextChecked } : o
        ),
      };
    });

    OrdersService.toggleOrderBagCheck(assignment.id, orderId).catch((err) => {
      setErrorMessage(err?.message || 'Could not select this order yet.');
      loadAssignment();
    });
  };

  const handleSelectAll = () => {
    if (!assignment || !assignment.orders) return;
    const readyList = assignment.orders.filter(isOrderReady);
    if (readyList.length === 0) {
      setErrorMessage('The kitchen is still preparing these orders. Select All activates once orders are marked ready.');
      return;
    }
    const shouldSelectAll = readyList.some((o) => !o.bagChecked);
    setErrorMessage('');
    setAssignment((prev) => {
      if (!prev || !prev.orders) return prev;
      return {
        ...prev,
        orders: prev.orders.map((o) => (isOrderReady(o) ? { ...o, bagChecked: shouldSelectAll } : { ...o, bagChecked: false })),
      };
    });
    readyList.forEach((o) => {
      if (o.bagChecked !== shouldSelectAll) {
        OrdersService.toggleOrderBagCheck(assignment.id, o.id).catch(() => loadAssignment());
      }
    });
  };

  const handleOpenGps = () => {
    const kCoords = kitchenToUse?.coordinates;
    const url = kCoords
      ? coords
        ? `https://www.google.com/maps/dir/?api=1&origin=${coords.latitude},${coords.longitude}&destination=${kCoords.latitude},${kCoords.longitude}&travelmode=two-wheeler`
        : `https://www.google.com/maps/search/?api=1&query=${kCoords.latitude},${kCoords.longitude}`
      : `https://maps.google.com/?q=${encodeURIComponent(`${kitchenToUse?.name || 'Macra Ameerpet'}, ${kitchenToUse?.address || kitchenToUse?.location || 'Near AAA Mall Ameerpet'}`)}`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank');
    } else {
      Linking.openURL(url).catch(() => {
        alert(`Opening navigation to ${kitchenToUse?.name || 'Macra Ameerpet'}...`);
      });
    }
  };

  const handleConfirmPickup = async () => {
    const eligibleIds = (assignment.orders || [])
      .filter((o) => o.bagChecked && isOrderReady(o))
      .map((o) => o.id);
    if (eligibleIds.length === 0) {
      setErrorMessage('The kitchen is preparing your order. Pickup will become available once the chef marks it ready.');
      return;
    }
    setSubmitting(true);
    setErrorMessage('');
    const result = await OrdersService.confirmKitchenPickup(assignment.id, eligibleIds);
    setSubmitting(false);

    if (result.success) {
      const firstPicked = result.assignment.orders.find((o) => o.bagChecked || eligibleIds.includes(o.id));
      router.replace({
        pathname: '/tracking',
        params: {
          assignmentId: assignment.id,
          orderId: firstPicked ? firstPicked.id : assignment.orders[0].id,
        },
      });
    } else {
      setErrorMessage(result.error);
      loadAssignment();
    }
  };

  if (loading) {
    return (
      <ResponsiveContainer>
        <LoadingIndicator variant="map" fullScreen />
      </ResponsiveContainer>
    );
  }

  if (!assignment) {
    return (
      <ResponsiveContainer
        scrollable={true}
        header={
          <Header
            stage="07 / 12 · RIDER JOURNEY"
            title="To the kitchen"
            showBack
            onBack={() => router.replace('/orders')}
          />
        }>
        <EmptyState
          icon="📦"
          title="Assignment not found"
          description="This assignment could not be loaded or is no longer active."
          actionTitle="View Orders"
          onAction={() => router.replace('/orders')}
        />
      </ResponsiveContainer>
    );
  }

  const readyOrders = (assignment.orders || []).filter(isOrderReady);
  const checkedOrders = readyOrders.filter((o) => o.bagChecked);
  const checkedCount = checkedOrders.length;
  const canConfirm = checkedCount > 0 && !submitting;

  const roadRoute = useRoadRoute(coords, kitchenToUse?.coordinates);
  const liveDistance = roadRoute.distanceKm;
  const liveEta = roadRoute.etaMinutes ?? (assignment?.etaMinutes ?? null);

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          stage={
            hasArrived
              ? '08 / 12 · RIDER JOURNEY'
              : '07 / 12 · RIDER JOURNEY'
          }
          title={hasArrived ? 'Confirm pickup' : 'To the kitchen'}
          subtitle={
            hasArrived
              ? `At ${assignment.kitchen.name} · ${readyOrders.length} of ${(assignment.orders || []).length} ready for pickup`
              : `${assignment.assignmentNumber || assignment.id} · En route to ${assignment.kitchen.name} · ${readyOrders.length > 0 ? `${readyOrders.length} ready` : 'Kitchen preparing'}`
          }
          showBack
          onBack={() => {
            if (router.canGoBack && router.canGoBack()) {
              router.back();
            } else {
              router.replace('/orders');
            }
          }}
        />
      }>
      <View style={styles.content}>
        {errorMessage && !hasArrived ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}
        {!hasArrived ? (
          /* SCREEN 07: KITCHEN NAVIGATION */
          <View>
            {/* Real-time Telemetry Bar */}
            <View style={styles.telemetryBar}>
              <View style={styles.telemetryItem}>
                <View style={[styles.telemetryDot, isBackground && styles.telemetryDotBg]} />
                <Text style={styles.telemetryText}>
                  {coords
                    ? `GPS Live: ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)} (±${accuracy || 5}m)`
                    : 'GPS: Acquiring satellite lock...'}
                </Text>
              </View>
              <View style={styles.telemetryDivider} />
              <View style={styles.telemetryItem}>
                <Text style={styles.telemetryText}>
                  {network?.details || 'Online'}
                </Text>
              </View>
            </View>

            <MapView
              destination={kitchenToUse?.name || assignment.kitchen.name}
              destinationAddress={kitchenToUse?.address || kitchenToUse?.location}
              currentLocationName={displayAddress || address || (suburb && city && suburb.toLowerCase() !== city.toLowerCase() ? `${suburb}, ${city}` : suburb || 'Current Location')}
              district={kitchenToUse?.location?.split(',')?.[0]?.trim()?.toUpperCase() || 'ZONE'}
              distanceKm={liveDistance}
              etaMinutes={liveEta}
              targetCoords={kitchenToUse?.coordinates}
              highlightZone={assignment?.orders?.[0] ? getOrderZone(assignment.orders[0], kitchenToUse).zoneNumber : null}
              height={230}
              mapMode="google"
              style={styles.mapSpacing}
            />

            <Card variant="highlighted" padding="lg" style={styles.infoCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.stageTag}>{assignment.assignmentNumber || assignment.id} · PICKUP</Text>
                <Badge
                  label={String(assignment.status || 'accepted').toUpperCase().replace(/_/g, ' ')}
                  variant={String(assignment.status || '').toLowerCase() === 'assigned' ? 'assigned' : 'accepted'}
                  size="sm"
                />
              </View>

              <Text style={[styles.kitchenName, Typography.h2]}>
                {kitchenToUse?.name || assignment.kitchen.name}
              </Text>
              <Text style={[styles.kitchenAddress, Typography.bodyMedium]}>
                {kitchenToUse?.address || assignment.kitchen.address}
              </Text>

              <View style={styles.etaBadgeRow}>
                <View style={styles.metricPill}>
                  <Text style={styles.metricPillValue}>
                    {liveDistance != null ? `${liveDistance} km` : roadRoute.status === 'UNAVAILABLE' ? 'Unavailable' : 'Calculating...'}
                  </Text>
                  <Text style={styles.metricPillLabel}>
                    {roadRoute.status === 'STALE' ? 'Road distance (stale)' : 'Road distance to kitchen'}
                  </Text>
                </View>
                <View style={styles.metricPill}>
                  <Text style={styles.metricPillValue}>
                    {liveEta != null ? `${liveEta} min` : 'Updating...'}
                  </Text>
                  <Text style={styles.metricPillLabel}>
                    {liveEta != null ? `ETA ${liveEta} min to kitchen` : 'Traffic-aware ETA'}
                  </Text>
                </View>
              </View>
            </Card>

            <View style={styles.buttonStack}>
              <Button
                title="Navigate to kitchen"
                variant="outline"
                size="lg"
                onPress={handleOpenGps}
                fullWidth
                leftIcon={<Icon name="route" size={18} color={Palette.ink} />}
              />
              <Button
                title="I’ve arrived at kitchen"
                variant="primary"
                size="lg"
                loading={arriving}
                disabled={arriving}
                onPress={async () => {
                  setArriving(true);
                  setErrorMessage('');
                  try {
                    if (String(assignment.status || '').toLowerCase() === 'assigned') {
                      await OrdersService.acceptAssignment(assignment.id);
                    }
                    const updated = await OrdersService.markArrivedAtKitchen(assignment.id);
                    if (updated) setAssignment(updated);
                    setHasArrived(true);
                  } catch (e) {
                    const msg = e?.message || 'Could not update your arrival. Check your connection and try again.';
                    setErrorMessage(msg);
                    loadAssignment();
                  } finally {
                    setArriving(false);
                  }
                }}
                fullWidth
                leftIcon={<Icon name="check-circle" size={18} color={Palette.white} />}
              />
            </View>

            <Text style={styles.guidanceText}>
              Use the side entrance. Collect ready orders before leaving.
            </Text>
          </View>
        ) : (
          /* SCREEN 08: PICKUP CONFIRMATION (Rider's Choice of 1 or 2 orders) */
          <View>
            <Card variant="flat" padding="md" style={styles.arrivalBanner}>
              <Text style={[styles.arrivalKitchen, Typography.bodyBold]}>
                {assignment.kitchen.name}
              </Text>
              <Text style={[styles.arrivalTime, Typography.caption]}>
                {assignment.arrivedAtKitchenAt
                  ? `Arrived ${new Date(assignment.arrivedAtKitchenAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : 'Arrived at kitchen'}{' '}
                · Select ready orders to collect
              </Text>
            </Card>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Checklist of Orders - Rider can pick 1 or 2 */}
            <View style={styles.checklistSection}>
              <View style={styles.checklistTitleRow}>
                <Text style={styles.choiceHeading}>
                  SELECT ORDERS TO COLLECT:
                </Text>
                <Pressable
                  onPress={handleSelectAll}
                  disabled={readyOrders.length === 0}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.selectAllBtn,
                    readyOrders.length === 0 && styles.selectAllBtnDisabled,
                    pressed && readyOrders.length > 0 && { opacity: 0.7 },
                  ]}>
                  <Text style={[styles.selectAllText, readyOrders.length === 0 && styles.selectAllTextDisabled]}>
                    {readyOrders.length > 0 && checkedCount === readyOrders.length ? 'Deselect all' : 'Select ready bags ✓'}
                  </Text>
                </Pressable>
              </View>

              {assignment.orders.map((ord) => {
                const ordZone = getOrderZone(ord, kitchenToUse);
                const ready = isOrderReady(ord);
                const cancelled = isOrderCancelled(ord);
                return (
                  <Card
                    key={ord.id}
                    variant={ord.bagChecked && ready ? 'highlighted' : 'flat'}
                    padding="md"
                    style={[styles.orderCheckCard, !ready && styles.orderCheckCardWaiting]}>
                    <View style={styles.orderHeaderRow}>
                      <View style={styles.orderHeaderLeft}>
                        <Text style={styles.orderIdText}>{ord.orderNumber}</Text>
                        {ordZone && (
                          <View
                            style={[
                              styles.orderZoneBadgeCompact,
                              { backgroundColor: ordZone.bgColor, borderColor: ordZone.borderColor },
                            ]}>
                            <Text style={[styles.orderZoneBadgeTextCompact, { color: ordZone.color }]}>
                              ◎ {ordZone.badgeText}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Badge
                        label={cancelled ? 'CANCELLED' : ready ? 'READY FOR PICKUP' : 'PREPARING · WAITING'}
                        variant={cancelled ? 'error' : ready ? 'completed' : 'assigned'}
                        size="sm"
                      />
                    </View>

                    <Text style={[styles.customerName, Typography.bodyBold]}>
                      {ord.customer.name}
                    </Text>
                    <Text style={styles.orderSummaryText}>
                      {ord.items.length} items · {ord.payment?.status || (ord.payment?.amount != null ? `₹${ord.payment.amount}` : '')}
                    </Text>

                    <View style={styles.itemsBox}>
                      {ord.items.map((item, idx) => (
                        <Text key={idx} style={styles.itemLine}>
                          • {item.quantity} × {item.name}
                        </Text>
                      ))}
                    </View>

                    {!ready ? (
                      <View style={styles.waitingKitchenBox}>
                        <Text style={styles.waitingKitchenText}>
                          {cancelled
                            ? 'This order was cancelled and cannot be picked up.'
                            : 'The kitchen is preparing your order. Pickup will become available once the chef marks it ready.'}
                        </Text>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => handleToggleCheck(ord.id)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={({ pressed }) => [
                          styles.checkboxRow,
                          ord.bagChecked && styles.checkboxRowChecked,
                          pressed && { opacity: 0.7 },
                        ]}>
                        <View
                          style={[
                            styles.checkboxSquare,
                            ord.bagChecked && styles.checkboxSquareChecked,
                          ]}>
                          {ord.bagChecked && <Text style={styles.checkmarkIcon}>✓</Text>}
                        </View>
                        <Text style={styles.checkboxLabel}>
                          {ord.bagChecked ? 'Selected for pickup' : 'Tap to select this order'}
                        </Text>
                      </Pressable>
                    )}
                  </Card>
                );
              })}
            </View>

            {/* Ready summary card */}
            <Card variant="flat" padding="md" style={styles.summaryCard}>
              <View style={styles.summaryTop}>
                <Text style={[styles.summaryTitle, Typography.bodyBold]}>
                  {readyOrders.length > 0 ? 'Ready to head out?' : 'Waiting for kitchen'}
                </Text>
                <Badge
                  label={`${checkedCount} of ${readyOrders.length} ready selected`}
                  variant={checkedCount > 0 ? 'completed' : 'assigned'}
                  size="sm"
                />
              </View>
              <Text style={styles.summarySub}>
                {readyOrders.length > 0
                  ? 'You can pick 1 or more ready orders based on your preference and bag space.'
                  : 'Pickup unlocks automatically as soon as the chef marks an order Ready for Pickup.'}
              </Text>

              <View style={styles.ctaWrapper}>
                <Button
                  title={
                    readyOrders.length === 0
                      ? 'Waiting for kitchen to mark ready'
                      : checkedCount === 0
                        ? 'Select at least 1 ready order to pick up'
                        : `Confirm pickup · ${checkedCount} order${checkedCount > 1 ? 's' : ''}`
                  }
                  disabled={!canConfirm}
                  loading={submitting}
                  size="lg"
                  fullWidth
                  onPress={handleConfirmPickup}
                />
              </View>
            </Card>

            <Text style={styles.guidanceText}>
              Collect selected sealed bags and secure them in your thermal carrier.
            </Text>
          </View>
        )}
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  telemetryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: Spacing.sm,
  },
  telemetryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  telemetryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  telemetryDotBg: {
    backgroundColor: '#3B82F6',
  },
  telemetryDivider: {
    width: 1,
    height: 10,
    backgroundColor: '#CBD5E1',
    marginHorizontal: 4,
  },
  telemetryText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
    fontVariant: ['tabular-nums'],
  },
  mapSpacing: {
    marginBottom: Spacing.md,
  },
  infoCard: {
    marginBottom: Spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  stageTag: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.primary,
    letterSpacing: 0.6,
  },
  kitchenName: {
    color: Palette.ink,
  },
  kitchenAddress: {
    color: Palette.muted,
    marginTop: 4,
  },
  etaBadgeRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: Spacing.md,
  },
  metricPill: {
    backgroundColor: '#F3F6F4',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  metricPillValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  metricPillLabel: {
    fontSize: 11,
    color: Palette.muted,
  },
  buttonStack: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  guidanceText: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: 4,
  },
  arrivalBanner: {
    backgroundColor: Palette.pastelPetal,
    borderColor: '#FFB8DC',
    marginBottom: Spacing.md,
  },
  arrivalKitchen: {
    color: Palette.primary,
  },
  arrivalTime: {
    color: Palette.ink,
    marginTop: 2,
  },
  errorBox: {
    backgroundColor: Palette.redBg,
    padding: 10,
    borderRadius: Radius.sm,
    marginBottom: Spacing.md,
  },
  errorText: {
    ...Typography.caption,
    color: Palette.redError,
    fontWeight: '700',
  },
  checklistSection: {
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  checklistTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  choiceHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.muted,
    letterSpacing: 0.8,
  },
  selectAllBtn: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: Radius.xs,
    backgroundColor: Palette.pastelPetal,
    borderWidth: 1,
    borderColor: '#FFB8DC',
    cursor: 'pointer',
  },
  selectAllText: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.primary,
  },
  selectAllBtnDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    cursor: 'default',
  },
  selectAllTextDisabled: {
    color: Palette.muted,
  },
  orderCheckCard: {
    backgroundColor: Palette.white,
  },
  orderCheckCardWaiting: {
    borderColor: '#FDE68A',
    backgroundColor: '#FFFDF7',
  },
  waitingKitchenBox: {
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    backgroundColor: Palette.amberBg,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  waitingKitchenText: {
    ...Typography.caption,
    color: '#92400E',
    fontWeight: '600',
  },
  orderHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  orderHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
    marginRight: 6,
  },
  orderZoneBadgeCompact: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.xs,
    borderWidth: 1,
  },
  orderZoneBadgeTextCompact: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  orderIdText: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.primary,
  },
  customerName: {
    color: Palette.ink,
  },
  orderSummaryText: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 2,
  },
  itemsBox: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
  },
  itemLine: {
    ...Typography.caption,
    color: Palette.ink,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    backgroundColor: '#FAFCFA',
    borderWidth: 1.5,
    borderColor: Palette.line,
    cursor: 'pointer',
    userSelect: 'none',
  },
  checkboxRowChecked: {
    backgroundColor: Palette.pastelPetal,
    borderColor: '#FFB8DC',
  },
  checkboxSquare: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Palette.muted,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.white,
  },
  checkboxSquareChecked: {
    borderColor: Palette.primary,
    backgroundColor: Palette.primary,
  },
  checkmarkIcon: {
    color: Palette.white,
    fontSize: 13,
    fontWeight: '900',
  },
  checkboxLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  summaryCard: {
    marginBottom: Spacing.md,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryTitle: {
    color: Palette.ink,
  },
  summarySub: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 4,
  },
  ctaWrapper: {
    marginTop: Spacing.md,
  },
});
