import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { LocationPermissionModal } from '@/components/LocationPermissionModal';
import {
  Badge,
  BrandHeader,
  Button,
  Card,
  DeliveryMap,
  HeaderIconButton,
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
import { useAuth } from '@/context/AuthContext';
import { useLocationStatus } from '@/hooks/useLocationStatus';
import { ApiClient, clearApiCache } from '@/services/apiClient';
import {
  assignmentStatus,
  callNumber,
  firstName,
  greeting,
  isCod,
  itemCount,
  kitchenProgress,
  openDirections,
  ORDER_STATE,
  ordersCountLabel,
  readablePlace,
  rupees,
  todayLabel,
} from '@/services/display';
import { LocationService } from '@/services/locationService';
import { NotificationService } from '@/services/notificationService';
import { NotificationsService } from '@/services/notificationsService';
import { OrdersService } from '@/services/ordersService';
import { normalizeRider } from '@/services/riderProfile';
import { straightLineMeters, toPoint, useRoadRoute } from '@/services/routeService';
import { onRiderSocketReconnect, subscribeRiderSocket } from '@/services/socketClient';
import { formatRadius, getOrderZone, kitchenCoverage } from '@/services/zoneService';

const DONE = ['completed', 'delivered', 'cancelled', 'rejected'];
const ON_THE_ROAD = ['picked_up', 'out_for_delivery', 'ongoing'];
const isActive = (a) => !DONE.includes(String(a?.status || '').toLowerCase());

function istDay(val) {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export default function HomeScreen() {
  const router = useRouter();
  const { rider } = useAuth();
  const currentRider = normalizeRider(rider);

  const [assignments, setAssignments] = useState(() => OrdersService.getCachedAssignments() || []);
  const [liveStatus, setLiveStatus] = useState(null);
  const [isOnline, setIsOnline] = useState(() => Boolean(rider?.isOnline));
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');
  const [loading, setLoading] = useState(() => !(OrdersService.getCachedAssignments() || []).length);
  const [toast, setToast] = useState('');
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [unread, setUnread] = useState(0);
  const toastTimer = useRef(null);

  const location = useLocationStatus();
  const { coords, displayAddress } = location;

  const showToast = (message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 4000);
  };

  const loadUnread = async () => {
    try {
      const list = await NotificationsService.getNotifications();
      setUnread(Array.isArray(list) ? list.filter((n) => !n.read).length : 0);
    } catch {
      // Keep the last known count; never invent one.
    }
  };

  const loadStatus = () =>
    ApiClient.raiders
      .getStatus()
      .then((status) => {
        if (!status) return;
        setLiveStatus(status);
        if (typeof status.isOnline === 'boolean') setIsOnline(status.isOnline);
      })
      .catch(() => {});

  const loadAssignments = async () => {
    try {
      const all = await OrdersService.getAssignments();
      setAssignments(Array.isArray(all) ? all : []);
    } finally {
      setLoading(false);
    }
  };

  const refreshAll = async () => {
    await Promise.all([loadAssignments(), loadStatus(), loadUnread()]);
  };

  useEffect(() => {
    NotificationService.init().catch(() => {});
    // Initial fetch on mount; state is only set after the requests resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refreshAll();
    LocationService.checkPermissions().then((p) => !p.granted && setShowLocationModal(true));
    if (typeof window !== 'undefined') {
      window.addEventListener('macra:rider-refresh', refreshAll);
    }
    return () => {
      clearTimeout(toastTimer.current);
      if (typeof window !== 'undefined') {
        window.removeEventListener('macra:rider-refresh', refreshAll);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshAll();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // Realtime: new assignments, kitchen ready, cancellations and delivery-area changes; 15 s fallback while online.
  useEffect(() => {
    const offs = [
      subscribeRiderSocket('assignment:assigned', (evt) => {
        loadAssignments();
        loadUnread();
        const count = Array.isArray(evt?.orders) ? evt.orders.length : 1;
        showToast(`New delivery assigned · ${ordersCountLabel(count)}`);
        NotificationService.notifyNewAssignment(evt?.assignmentCode || 'New delivery', evt?.kitchenName || 'Macra').catch(() => {});
      }),
      subscribeRiderSocket('assignment:order_ready', (evt) => {
        loadAssignments();
        loadUnread();
        showToast(evt?.orderNumber ? `Order ${evt.orderNumber} is ready for pickup` : 'An order is ready for pickup');
        NotificationService.notifyOrderReady(evt?.orderNumber || 'Order', evt?.kitchenName || 'Macra').catch(() => {});
      }),
      subscribeRiderSocket('assignment:updated', () => loadAssignments()),
      subscribeRiderSocket('assignment:order_cancelled', () => {
        loadAssignments();
        loadUnread();
      }),
      subscribeRiderSocket('kitchen:coverage-updated', () => {
        clearApiCache();
        loadAssignments();
      }),
      onRiderSocketReconnect(() => refreshAll()),
    ];
    const timer = isOnline ? setInterval(() => { loadAssignments(); loadStatus(); }, 15000) : null;
    return () => {
      offs.forEach((off) => off());
      if (timer) clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  const activeAssignments = useMemo(() => assignments.filter(isActive), [assignments]);
  const active = activeAssignments[0] || null;
  const otherActive = activeAssignments.slice(1);
  const kitchen = active?.kitchen || null;
  const liveKitchens = useMemo(
    () => (Array.isArray(liveStatus?.activeKitchens) ? liveStatus.activeKitchens : []),
    [liveStatus]
  );
  // Show the kitchen covering the active delivery, or the nearest open/assigned kitchen in the rider's zone.
  const areaKitchen = useMemo(() => {
    if (kitchen) {
      const liveMatch = liveKitchens.find((k) => k?.id && k.id === kitchen.id);
      return liveMatch ? { ...kitchen, ...liveMatch, coverage: liveMatch.coverage || kitchen.coverage } : kitchen;
    }
    const openPool = liveKitchens.filter((k) => k?.isOpen !== false && k?.status !== 'CLOSED');
    const riderPoint = toPoint(coords);
    if (openPool.length && riderPoint) {
      const ranked = openPool
        .map((k) => {
          const kp = toPoint(k.coordinates);
          const dist = kp ? straightLineMeters(riderPoint, kp) : null;
          const radius = Number(k.coverage?.radiusMeters);
          const inside = dist != null && Number.isFinite(radius) && dist <= radius;
          return { k, dist, inside };
        })
        .sort((a, b) => {
          if (a.inside !== b.inside) return a.inside ? -1 : 1;
          if (a.dist != null && b.dist != null) return a.dist - b.dist;
          return 0;
        });
      if (ranked[0]?.k) return ranked[0].k;
    }
    if (liveStatus?.activeKitchen) return liveStatus.activeKitchen;
    if (openPool[0]) return openPool[0];
    const stamp = (a) => Date.parse(a?.updatedAt || a?.completedAt || a?.createdAt || '') || 0;
    const recent = [...assignments].sort((a, b) => stamp(b) - stamp(a)).find((a) => kitchenCoverage(a?.kitchen));
    if (recent?.kitchen) {
      const liveMatch = liveKitchens.find((k) => k?.id && k.id === recent.kitchen.id);
      return liveMatch ? { ...recent.kitchen, ...liveMatch } : recent.kitchen;
    }
    return null;
  }, [kitchen, liveKitchens, liveStatus, coords, assignments]);
  const coverage = useMemo(() => kitchenCoverage(areaKitchen), [areaKitchen]);
  const onTheRoad = ON_THE_ROAD.includes(String(active?.status || '').toLowerCase());
  const nextStop = onTheRoad ? (active?.orders || []).find((o) => !ORDER_STATE.delivered(o) && !ORDER_STATE.cancelled(o)) : null;
  const routeKitchen = kitchen || (isOnline && areaKitchen?.isOpen !== false && areaKitchen?.status !== 'CLOSED' ? areaKitchen : null);
  const destination = nextStop
    ? { coordinates: toPoint(nextStop.customer?.coordinates), label: nextStop.customer?.name || 'Customer', kind: 'customer' }
    : routeKitchen?.coordinates
      ? { coordinates: toPoint(routeKitchen.coordinates), label: routeKitchen.name, kind: 'kitchen', kitchen: routeKitchen }
      : null;
  const route = useRoadRoute(coords, destination?.coordinates, { enabled: Boolean(destination?.coordinates) });

  const metrics = useMemo(() => {
    if (liveStatus?.todayMetrics) return liveStatus.todayMetrics;
    const today = istDay(new Date());
    let activeOrders = 0;
    let delivered = 0;
    let orders = 0;
    for (const a of assignments) {
      const aStatus = String(a.status || '').toLowerCase();
      if (aStatus === 'cancelled' || aStatus === 'rejected') continue;
      const done = DONE.includes(aStatus);
      for (const o of a.orders || []) {
        if (ORDER_STATE.cancelled(o)) continue;
        const isDelivered = ORDER_STATE.delivered(o) || aStatus === 'completed' || aStatus === 'delivered';
        if (!done && !isDelivered) activeOrders += 1;
        if (isDelivered && istDay(o.deliveredAt || a.completedAt || o.updatedAt || a.updatedAt) === today) delivered += 1;
        if (istDay(o.createdAt || a.assignedAt || a.createdAt) === today || istDay(o.deliveredAt || a.completedAt) === today || (!done && !isDelivered)) orders += 1;
      }
    }
    return { activeOrders, delivered, orders };
  }, [assignments, liveStatus]);

  const toggleAvailability = async () => {
    if (savingAvailability) return;
    const next = !isOnline;
    setSavingAvailability(true);
    setAvailabilityError('');
    try {
      // The switch only changes once the server has accepted the new status.
      const updated = await ApiClient.raiders.updateAvailability(next);
      setIsOnline(typeof updated?.isOnline === 'boolean' ? updated.isOnline : next);
      showToast(next ? 'You’re online. New deliveries will come to you.' : 'You’re offline. You won’t get new deliveries.');
    } catch (err) {
      setAvailabilityError(
        err?.status || err?.code === 'TIMEOUT'
          ? err.message || 'Your status could not be changed.'
          : 'Could not reach Macra. Check your connection and try again.'
      );
    } finally {
      setSavingAvailability(false);
    }
  };

  const place = readablePlace(displayAddress);
  const name = firstName(currentRider.name);
  const status = assignmentStatus(active);
  const activeOrders = (active?.orders || []).filter((o) => !ORDER_STATE.cancelled(o));

  return (
    <ResponsiveContainer
      scrollable
      header={
        <BrandHeader
          onRefresh={refreshAll}
          rightAction={
            <>
              <HeaderIconButton icon="chat" label="Messages" onPress={() => router.push('/chat')} />
              <HeaderIconButton icon="bell" label="Notifications" badgeCount={unread} onPress={() => router.push('/notifications')} />
            </>
          }
        />
      }>
      <LocationPermissionModal
        visible={showLocationModal}
        onPermissionGranted={() => setShowLocationModal(false)}
        onDismiss={() => setShowLocationModal(false)}
      />

      <View style={styles.content}>
        <Text style={[Typography.h2, styles.pageTitle]} accessibilityRole="header">
          Active duty
        </Text>
        <Text style={[Typography.secondary, styles.pageSub]}>Your deliveries and assignments</Text>

        {toast ? (
          <View style={styles.toast} accessibilityLiveRegion="polite">
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        ) : null}

        {/* Greeting */}
        <Card padding="md" style={styles.block}>
          <View style={styles.greetRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{currentRider.initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={Typography.cardTitle}>
                {greeting()}
                {name ? `, ${name}` : ''}
              </Text>
              <Text style={[Typography.secondary, { marginTop: 2 }]} numberOfLines={1}>
                {[place, todayLabel()].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </View>
        </Card>

        {/* Availability */}
        <Card padding="md" style={styles.block}>
          <View style={styles.availRow}>
            <View style={[styles.dot, { backgroundColor: isOnline ? Palette.success : Palette.faint }]} />
            <View style={{ flex: 1 }}>
              <Text style={Typography.label}>{isOnline ? 'You’re online' : 'You’re offline'}</Text>
              <Text style={Typography.caption}>
                {savingAvailability
                  ? isOnline ? 'Going offline...' : 'Going online...'
                  : isOnline ? 'Ready for assignments in your zone' : 'Go online to receive deliveries'}
              </Text>
            </View>
            {savingAvailability ? <ActivityIndicator size="small" color={Palette.action} style={{ marginRight: 8 }} /> : null}
            <Pressable
              onPress={toggleAvailability}
              disabled={savingAvailability}
              accessibilityRole="switch"
              accessibilityLabel="Available for deliveries"
              accessibilityState={{ checked: isOnline, disabled: savingAvailability }}
              hitSlop={8}
              style={[styles.track, isOnline && styles.trackOn, savingAvailability && { opacity: 0.6 }]}>
              <View style={[styles.thumb, isOnline && styles.thumbOn]} />
            </Pressable>
          </View>
          {availabilityError ? (
            <Text style={styles.inlineError} accessibilityLiveRegion="polite">
              {availabilityError}
            </Text>
          ) : null}
        </Card>

        {/* Statistics */}
        <View style={styles.stats}>
          {[
            { icon: 'package', value: metrics.activeOrders, label: 'Active orders', tab: 'assigned' },
            { icon: 'check-circle', value: metrics.delivered, label: 'Delivered', tab: 'completed' },
            { icon: 'clock', value: metrics.orders, label: 'Orders today', tab: 'assigned' },
          ].map((s) => (
            <Pressable
              key={s.label}
              onPress={() => router.push({ pathname: '/orders', params: { tab: s.tab } })}
              accessibilityRole="button"
              accessibilityLabel={`${s.label}: ${loading ? 'loading' : s.value ?? 0}`}
              style={({ pressed }) => [styles.stat, pressed && { backgroundColor: Palette.surface }]}>
              <Icon name={s.icon} size={18} color={Palette.actionPressed} />
              {loading && !liveStatus ? (
                <Skeleton width={28} height={26} style={{ marginTop: 6 }} />
              ) : (
                <Text style={[Typography.stat, { marginTop: 4 }]}>{s.value ?? 0}</Text>
              )}
              <Text style={[Typography.caption, { textAlign: 'center' }]} numberOfLines={1}>
                {s.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Delivery area */}
        <View style={styles.sectionRow}>
          <Text style={Typography.h3} accessibilityRole="header">
            Delivery area
          </Text>
          {coverage ? (
            <Text style={[Typography.secondary, { flexShrink: 1, textAlign: 'right' }]} numberOfLines={1}>
              {[kitchen ? null : areaKitchen?.name, `${formatRadius(coverage.radiusMeters)} radius`].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
        </View>
        <DeliveryMap
          title="Delivery area"
          rider={coords}
          kitchen={areaKitchen ? { coordinates: areaKitchen.coordinates, name: areaKitchen.name } : null}
          customer={destination?.kind === 'customer' ? destination : null}
          coverage={coverage}
          route={route}
          height={200}
          statusLabel={location.status.label}
          statusTone={location.status.tone}
          fitTo={areaKitchen && !onTheRoad ? 'coverage' : 'route'}
        />
        <Card padding="md" style={[styles.block, styles.attached]}>
          <View style={styles.placeRow}>
            <View style={[styles.placeDot, { backgroundColor: Palette.routeBlue }]} />
            <View style={{ flex: 1 }}>
              <Text style={Typography.caption}>Current location</Text>
              <Text style={Typography.label} numberOfLines={1}>
                {place || location.status.label}
              </Text>
            </View>
          </View>
          {destination ? (
            <>
              <View style={styles.placeRow}>
                <View style={[styles.placeDot, { backgroundColor: destination.kind === 'kitchen' ? Palette.action : Palette.ink }]} />
                <View style={{ flex: 1 }}>
                  <Text style={Typography.caption}>
                    {destination.kind === 'kitchen' ? (active ? 'Assigned kitchen' : 'Active kitchen') : 'Next delivery'}
                  </Text>
                  <Text style={Typography.label} numberOfLines={1}>
                    {destination.kind === 'kitchen'
                      ? [destination.kitchen?.name, destination.kitchen?.address].filter(Boolean).join(' · ')
                      : [nextStop?.customer?.name, nextStop?.orderNumber].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              </View>
              <View style={styles.divider} />
              <RouteSummary route={route} origin={coords} destination={destination.coordinates} />
              {destination.coordinates ? (
                <Button
                  title={destination.kind === 'kitchen' ? 'Navigate to kitchen' : 'Navigate to delivery'}
                  size="md"
                  fullWidth
                  style={{ marginTop: Spacing.sm }}
                  onPress={() => openDirections(destination.coordinates, coords)}
                  leftIcon={<Icon name="navigate" size={16} color={Palette.white} />}
                  rightIcon={<Icon name="arrow-right" size={16} color={Palette.white} />}
                  accessibilityLabel={`Navigate to ${destination.label} in Maps`}
                />
              ) : null}
            </>
          ) : (
            <Text style={[Typography.secondary, { marginTop: 8 }]}>
              {isOnline ? 'No active assignment. The kitchen and route appear here when one arrives.' : 'You are offline.'}
            </Text>
          )}
        </Card>

        {/* Active kitchen */}
        <View style={styles.sectionRow}>
          <Text style={Typography.h3} accessibilityRole="header">
            Active kitchen
          </Text>
          {active ? (
            <Text style={Typography.secondary}>{ordersCountLabel(activeOrders.length)}</Text>
          ) : liveKitchens.filter((k) => k?.isOpen !== false && k?.status !== 'CLOSED').length > 1 ? (
            <Text style={Typography.secondary}>
              {liveKitchens.filter((k) => k?.isOpen !== false && k?.status !== 'CLOSED').length} kitchens open
            </Text>
          ) : null}
        </View>

        {loading && !active && !areaKitchen ? (
          <Card padding="md" style={styles.block}>
            <Skeleton width="60%" height={20} />
            <Skeleton width="80%" height={14} style={{ marginTop: 10 }} />
            <Skeleton width="100%" height={48} style={{ marginTop: 16 }} />
          </Card>
        ) : !active ? (
          !isOnline ? (
            <Card padding="lg" style={[styles.block, styles.empty]}>
              <Icon name="power" size={24} color={Palette.faint} />
              <Text style={[Typography.label, { marginTop: 8 }]}>You’re offline</Text>
              <Text style={[Typography.secondary, { textAlign: 'center', marginTop: 4 }]}>
                Go online to start receiving deliveries.
              </Text>
            </Card>
          ) : areaKitchen && areaKitchen.isOpen !== false && areaKitchen.status !== 'CLOSED' ? (
            <Card padding="md" style={styles.block}>
              <View style={styles.kitchenTop}>
                <View style={styles.kitchenIcon}>
                  <Icon name="store" size={20} color={Palette.actionPressed} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={Typography.cardTitle} numberOfLines={1}>
                    {areaKitchen.name || 'Macra Kitchen'}
                  </Text>
                  <KitchenMapLink kitchen={areaKitchen} origin={coords} />
                </View>
                <Badge
                  label={areaKitchen.status === 'BUSY' ? 'Busy' : 'Open'}
                  variant={areaKitchen.status === 'BUSY' ? 'warning' : 'online'}
                  size="sm"
                />
              </View>
              <View style={styles.chips}>
                {coverage ? <Text style={styles.chip}>{formatRadius(coverage.radiusMeters)} delivery area</Text> : null}
                <Text style={styles.chip}>Waiting for delivery</Text>
              </View>
              <View style={styles.divider} />
              <Text style={Typography.secondary}>
                Kitchen is open and active. New deliveries appear here automatically.
              </Text>
            </Card>
          ) : (
            <Card padding="lg" style={[styles.block, styles.empty]}>
              <Icon name="package" size={24} color={Palette.faint} />
              <Text style={[Typography.label, { marginTop: 8 }]}>
                {liveStatus ? 'No active kitchen' : 'Waiting for delivery'}
              </Text>
              <Text style={[Typography.secondary, { textAlign: 'center', marginTop: 4 }]}>
                {liveStatus
                  ? 'All kitchens in your zone are currently closed.'
                  : 'New deliveries appear here automatically.'}
              </Text>
            </Card>
          )
        ) : (
          <>
          <Card padding="md" style={styles.block}>
            <View style={styles.kitchenTop}>
              <View style={styles.kitchenIcon}>
                <Icon name="store" size={20} color={Palette.actionPressed} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={Typography.cardTitle} numberOfLines={1}>
                  {kitchen?.name || 'Kitchen'}
                </Text>
                <KitchenMapLink kitchen={kitchen} origin={coords} />
              </View>
              <Badge label={status.label} variant={status.variant} size="sm" />
            </View>

            <View style={styles.chips}>
              <Text style={styles.chip}>{ordersCountLabel(activeOrders.length)}</Text>
              <Text style={styles.chip}>{kitchenProgress(active)}</Text>
              {active.pickupDeadline ? <Text style={styles.chip}>Pickup by {active.pickupDeadline}</Text> : null}
            </View>

            <View style={styles.divider} />
            {activeOrders.map((o) => {
              const zone = getOrderZone(o, kitchen);
              return (
                <View key={o.id} style={styles.orderRow}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={Typography.label} numberOfLines={1}>
                      {o.orderNumber}
                      <Text style={Typography.labelMuted}> · {o.customer?.name || 'Customer'}</Text>
                    </Text>
                    <Text style={Typography.caption}>
                      {[itemCount(o), zone?.label].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  <Text style={[styles.pay, isCod(o) && styles.payCod]}>
                    {isCod(o) ? `COD ${rupees(o.payment?.amountToCollect) || ''}` : 'Paid'}
                  </Text>
                </View>
              );
            })}

            <Button
              title="Show orders"
              size="lg"
              fullWidth
              style={{ marginTop: Spacing.md }}
              onPress={() => router.push({ pathname: '/order-details', params: { assignmentId: active.id } })}
            />
            {kitchen?.phone ? (
              <Button
                title="Call kitchen"
                variant="outline"
                fullWidth
                style={{ marginTop: Spacing.xs }}
                leftIcon={<Icon name="phone" size={16} color={Palette.ink} />}
                onPress={() => callNumber(kitchen.phone)}
              />
            ) : null}
            <Text style={[Typography.caption, styles.hint]}>
              {onTheRoad ? 'Deliver the picked-up orders in stop order.' : 'Collect ready orders from the kitchen counter before heading out.'}
            </Text>
          </Card>
          {otherActive.length > 0 ? (
            <View style={{ marginTop: Spacing.sm, gap: Spacing.xs }}>
              <Text style={Typography.label}>Additional assigned deliveries ({otherActive.length})</Text>
              {otherActive.map((item) => {
                const st = assignmentStatus(item);
                const itemOrders = (item.orders || []).filter((o) => !ORDER_STATE.cancelled(o));
                return (
                  <Card key={item.id} padding="md" style={styles.block}>
                    <View style={styles.kitchenTop}>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={Typography.cardTitle} numberOfLines={1}>
                          {item.kitchen?.name || 'Kitchen'}
                        </Text>
                        <Text style={Typography.caption}>
                          {itemOrders.map((o) => o.orderNumber).join(', ') || ordersCountLabel(itemOrders.length)}
                        </Text>
                      </View>
                      <Badge label={st.label} variant={st.variant} size="sm" />
                    </View>
                    <Button
                      title="Open order"
                      variant="outline"
                      size="sm"
                      fullWidth
                      style={{ marginTop: Spacing.sm }}
                      onPress={() => router.push({ pathname: '/order-details', params: { assignmentId: item.id } })}
                    />
                  </Card>
                );
              })}
            </View>
          ) : null}
          </>
        )}
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxl },
  pageTitle: { marginTop: Spacing.xs },
  pageSub: { marginBottom: Spacing.md },
  block: { marginBottom: Spacing.sm },
  attached: { marginTop: Spacing.xs },
  toast: { backgroundColor: Palette.ink, borderRadius: Radius.md, paddingVertical: 10, paddingHorizontal: 14, marginBottom: Spacing.sm },
  toastText: { color: Palette.white, fontSize: 14, fontWeight: '500' },
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: Palette.blush, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 15, fontWeight: '600', color: Palette.actionPressed },
  availRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  track: { width: 50, height: 30, borderRadius: 15, backgroundColor: '#D4D4D8', padding: 3, justifyContent: 'center' },
  trackOn: { backgroundColor: Palette.action },
  thumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: Palette.white },
  thumbOn: { alignSelf: 'flex-end' },
  inlineError: { marginTop: 8, fontSize: 13, color: Palette.redError },
  stats: { flexDirection: 'row', gap: Spacing.xs, marginBottom: Spacing.sm },
  stat: {
    flex: 1,
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.lg,
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: Spacing.lg, marginBottom: Spacing.sm },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  placeDot: { width: 10, height: 10, borderRadius: 5 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { height: 1, backgroundColor: Palette.divider, marginVertical: Spacing.sm },
  empty: { alignItems: 'center' },
  kitchenTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  kitchenIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: Palette.blush, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: Spacing.sm },
  chip: { fontSize: 13, color: '#3F3F46', backgroundColor: Palette.surface, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5, overflow: 'hidden' },
  orderRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  pay: { fontSize: 13, fontWeight: '600', color: Palette.muted },
  payCod: { color: Palette.actionPressed },
  hint: { textAlign: 'center', marginTop: Spacing.sm },
});
