import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { LocationPermissionModal } from '@/components/LocationPermissionModal';
import {
  Badge,
  Button,
  Card,
  Header,
  Icon,
  LoadingIndicator,
  MiniMapView,
  ResponsiveContainer,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { ApiClient } from '@/services/apiClient';
import { useRealtimeLocation } from '@/hooks/useRealtimeLocation';
import { LocationService } from '@/services/locationService';
import { normalizeRider } from '@/services/riderProfile';
import { NotificationService } from '@/services/notificationService';
import { NotificationsService } from '@/services/notificationsService';
import { OrdersService } from '@/services/ordersService';
import { getOrderZone } from '@/services/zoneService';

const DONE_ASSIGNMENT_STATUSES = ['completed', 'delivered', 'cancelled', 'rejected'];

export default function DashboardScreen() {
  const router = useRouter();
  const { isAuthenticated, hasSeenSplash, rider } = useAuth();

  const [activeAssignment, setActiveAssignment] = useState(() => {
    const cached = OrdersService.getCachedAssignments();
    return (cached || []).find((a) => !DONE_ASSIGNMENT_STATUSES.includes(String(a.status || '').toLowerCase())) || null;
  });
  const [allAssignments, setAllAssignments] = useState(() => OrdersService.getCachedAssignments() || []);
  const [liveStatus, setLiveStatus] = useState(null);
  // Online/offline is stored on the rider service (Admin reads it from there), so start from the
  // server's value instead of assuming "online".
  const [isOnline, setIsOnline] = useState(() => Boolean(rider?.isOnline));
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [loading, setLoading] = useState(() => {
    const cached = OrdersService.getCachedAssignments();
    return !(cached && cached.length > 0);
  });
  const [statusToast, setStatusToast] = useState('');
  const [showLocationModal, setShowLocationModal] = useState(false);

  const { coords, accuracy, isLive, network, address, suburb, city, displayAddress, getDistanceTo, getEtaTo } =
    useRealtimeLocation();
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const currentRider = normalizeRider(rider);

  const loadUnreadNotifications = async () => {
    try {
      const list = await NotificationsService.getNotifications();
      setUnreadNotifications(Array.isArray(list) ? list.filter((n) => !n.read).length : 0);
    } catch {}
  };

  const loadStatus = () => {
    ApiClient.raiders
      .getStatus()
      .then((status) => {
        if (status) {
          setLiveStatus(status);
          if (typeof status.isOnline === 'boolean') setIsOnline(status.isOnline);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadAssignment();
    loadUnreadNotifications();
    checkLocationPermission();
    loadStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // While online, look for newly assigned deliveries and updated metrics every 15 seconds.
  useEffect(() => {
    if (!isOnline) return undefined;
    loadAssignment();
    loadStatus();
    const timer = setInterval(() => {
      loadAssignment();
      loadStatus();
    }, 15000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  const checkLocationPermission = async () => {
    const perm = await LocationService.checkPermissions();
    if (!perm.granted) {
      setShowLocationModal(true);
    }
  };

  const loadedOnce = useRef(false);
  const loadAssignment = async () => {
    if (!loadedOnce.current) setLoading(true);
    loadedOnce.current = true;
    try {
      const all = await OrdersService.getAssignments();
      setAllAssignments(Array.isArray(all) ? all : []);
      // Only an unfinished job is "active"; finished ones stay in history.
      const DONE = ['completed', 'delivered', 'cancelled', 'rejected'];
      const current = (all || []).find((a) => !DONE.includes(String(a.status || '').toLowerCase()));
      setActiveAssignment(current || null);
    } finally {
      setLoading(false);
    }
  };

  const kitchenToUse = useMemo(() => {
    return activeAssignment?.kitchen || null;
  }, [activeAssignment]);

  const liveMetrics = useMemo(() => {
    const serverMetrics = liveStatus?.todayMetrics || currentRider.todayMetrics || {};
    if (!Array.isArray(allAssignments) || allAssignments.length === 0) {
      return {
        activeOrders: serverMetrics.activeOrders ?? 0,
        delivered: serverMetrics.delivered ?? 0,
        orders: serverMetrics.orders ?? 0,
      };
    }

    const istKey = (val) => {
      if (!val) return null;
      const d = new Date(val);
      if (Number.isNaN(d.getTime())) return null;
      try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
      } catch {
        return d.toISOString().slice(0, 10);
      }
    };
    const todayKey = istKey(new Date());
    const DONE_ASG = new Set(['completed', 'delivered', 'cancelled', 'rejected']);
    const COMPLETED_ASG = new Set(['completed', 'delivered']);

    let activeOrders = 0;
    let delivered = 0;
    let orders = 0;

    for (const asg of allAssignments) {
      const aStatus = String(asg.status || '').toLowerCase();
      const isCancelled = aStatus === 'cancelled' || aStatus === 'rejected';
      const isDone = DONE_ASG.has(aStatus);
      const isCompleted = COMPLETED_ASG.has(aStatus);

      for (const ord of asg.orders || []) {
        const oStatus = String(ord.status || '').toLowerCase();
        if (isCancelled || oStatus === 'cancelled') continue;
        const isOrdDelivered = oStatus === 'delivered' || isCompleted;

        if (!isDone && !isOrdDelivered) activeOrders += 1;
        if (isOrdDelivered && istKey(ord.deliveredAt || asg.completedAt || ord.updatedAt || asg.updatedAt) === todayKey) {
          delivered += 1;
        }
        const createdKey = istKey(ord.createdAt || asg.assignedAt || asg.createdAt);
        const deliveredKey = istKey(ord.deliveredAt || asg.completedAt);
        if (createdKey === todayKey || deliveredKey === todayKey || (!isDone && !isOrdDelivered)) {
          orders += 1;
        }
      }
    }

    return {
      activeOrders: liveStatus?.todayMetrics ? liveStatus.todayMetrics.activeOrders : activeOrders,
      delivered: liveStatus?.todayMetrics ? liveStatus.todayMetrics.delivered : delivered,
      orders: liveStatus?.todayMetrics ? liveStatus.todayMetrics.orders : orders,
    };
  }, [allAssignments, liveStatus, currentRider.todayMetrics]);

  const dynamicKitchenDistance =
    kitchenToUse?.coordinates && coords
      ? getDistanceTo(kitchenToUse.coordinates.latitude, kitchenToUse.coordinates.longitude)
      : activeAssignment?.distanceKm ?? null;

  const dynamicKitchenEta =
    kitchenToUse?.coordinates && coords
      ? getEtaTo(kitchenToUse.coordinates.latitude, kitchenToUse.coordinates.longitude)
      : activeAssignment?.etaMinutes ?? null;

  const kitchenMapUrl = kitchenToUse?.coordinates
    ? coords
      ? `https://www.google.com/maps/dir/?api=1&origin=${coords.latitude},${coords.longitude}&destination=${kitchenToUse.coordinates.latitude},${kitchenToUse.coordinates.longitude}&travelmode=two-wheeler`
      : `https://www.google.com/maps/search/?api=1&query=${kitchenToUse.coordinates.latitude},${kitchenToUse.coordinates.longitude}`
    : kitchenToUse
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${kitchenToUse.name || 'Macra Ameerpet'}, ${kitchenToUse.address || kitchenToUse.location || 'Near AAA Mall Ameerpet'}`
        )}`
      : '#';

  const greetingServiceZone = useMemo(() => {
    return `${suburb || 'Ameerpet'}, ${city || 'Hyderabad'}`;
  }, [suburb, city]);

  const toggleAvailability = async (val) => {
    if (savingAvailability) return;
    const previous = isOnline;
    setIsOnline(val);
    setSavingAvailability(true);
    try {
      const updated = await ApiClient.raiders.updateAvailability(val);
      if (updated && typeof updated.isOnline === 'boolean') setIsOnline(updated.isOnline);
      setStatusToast(val ? 'You’re online · Ready for assignments' : 'You’re offline · Shift paused');
    } catch (err) {
      setIsOnline(previous);
      setStatusToast(err?.message || 'Could not update your status. Check your connection and try again.');
    } finally {
      setSavingAvailability(false);
      setTimeout(() => setStatusToast(''), 2500);
    }
  };

  const handleOpenKitchenLocation = () => {
    if (!kitchenToUse) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(kitchenMapUrl, '_blank');
    } else {
      Linking.openURL(kitchenMapUrl).catch(() => {
        alert(`Opening Google Maps navigation to ${kitchenToUse.name}: ${kitchenToUse.location}`);
      });
    }
  };

  const handleLocationPermissionGranted = () => {
    setShowLocationModal(false);
    setStatusToast('Real-time GPS lock verified · Live dispatch active');
    setTimeout(() => setStatusToast(''), 3000);
  };

  if (loading) {
    return (
      <ResponsiveContainer>
        <LoadingIndicator variant="dashboard" fullScreen />
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          stage="04 / 12 · RIDER JOURNEY"
          title="Active Duty"
          onRefresh={() => {
            loadAssignment();
            loadStatus();
            loadUnreadNotifications();
          }}
          rightAction={
            <View style={styles.headerRightActions}>
              <Pressable
                onPress={() => router.push('/chat')}
                hitSlop={10}
                style={styles.headerCircleBtn}
                accessibilityRole="button"
                accessibilityLabel="Open customer & dispatch chat">
                <Icon name="chat" size={20} color={Palette.ink} />
                {activeAssignment ? <View style={styles.chatActiveDot} /> : null}
              </Pressable>

              <Pressable
                onPress={() => router.push('/notifications')}
                hitSlop={10}
                style={styles.headerCircleBtn}
                accessibilityRole="button"
                accessibilityLabel="Notifications">
                <Icon name="bell" size={20} color={Palette.ink} />
                {unreadNotifications > 0 ? (
                  <View style={styles.bellBadge}>
                    <Text style={styles.bellBadgeText}>{unreadNotifications}</Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
          }
        />
      }>
      {/* Location Permission Verification Modal */}
      <LocationPermissionModal
        visible={showLocationModal}
        onPermissionGranted={handleLocationPermissionGranted}
        onDismiss={() => setShowLocationModal(false)}
      />

      <View style={styles.content}>
        {/* Status Toast Notification */}
        {statusToast ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{statusToast}</Text>
          </View>
        ) : null}

        {/* Real-time GPS & Network Telemetry Pill */}
        <Pressable
          onPress={() => setShowLocationModal(true)}
          style={styles.telemetryBar}
          accessibilityRole="button"
          accessibilityLabel="GPS status indicator. Tap to review location permissions">
          <View style={styles.telemetryItem}>
            <View
              style={[
                styles.telemetryDot,
                !isLive && styles.telemetryDotSearching,
              ]}
            />
            <Text style={styles.telemetryText}>
              {isLive && coords
                ? `GPS Live: ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)} (±${accuracy || 5}m)`
                : 'GPS: Acquiring satellite fix · Tap to verify'}
            </Text>
          </View>
          <View style={styles.telemetryDivider} />
          <View style={styles.telemetryItem}>
            <Text style={styles.telemetryText}>
              {network?.details || 'Active Internet'}
            </Text>
          </View>
        </Pressable>

        {/* Courier Greeting & Availability Card */}
        <Card variant="flat" padding="lg" style={styles.greetingCard}>
          <View style={styles.greetingTopRow}>
            <Text style={[styles.welcomeText, Typography.h2]}>
              Good afternoon, {currentRider.name.split(' ')[0]}
            </Text>
            <Text style={[styles.shiftContextText, Typography.caption]}>
              {greetingServiceZone} · {currentRider.shiftDate}
            </Text>
          </View>

          <View style={styles.divider} />

          {/* Availability Toggle */}
          <View style={styles.availabilityRow}>
            <View style={styles.availabilityTextCol}>
              <View style={styles.statusPillRow}>
                <View
                  style={[
                    styles.statusPillDot,
                    { backgroundColor: isOnline ? Palette.primary : Palette.muted },
                  ]}
                />
                <Text style={styles.statusPillLabel}>
                  {isOnline ? 'You’re online' : 'You’re offline'}
                </Text>
              </View>
              <Text style={styles.availabilityHelper}>
                {isOnline
                  ? 'Ready for assignments in your zone'
                  : 'Switch to online to receive orders'}
              </Text>
            </View>

            <Pressable
              onPress={() => toggleAvailability(!isOnline)}
              hitSlop={8}
              style={[
                styles.customSwitchTrack,
                { backgroundColor: isOnline ? Palette.primary : '#E5E7EB' },
              ]}
              accessibilityRole="switch"
              accessibilityState={{ checked: isOnline }}
              accessibilityLabel="Rider availability switch">
              <View
                style={[
                  styles.customSwitchThumb,
                  isOnline ? styles.customSwitchThumbOn : styles.customSwitchThumbOff,
                ]}
              />
            </Pressable>
          </View>
        </Card>

        {/* Interactive Shift Metrics Grid */}
        <View style={styles.metricsGrid}>
          <Pressable
            onPress={() => router.push({ pathname: '/orders', params: { tab: 'assigned' } })}
            style={({ pressed }) => [styles.metricTile, pressed && styles.metricTilePressed]}>
            <Text style={[styles.metricNumber, { color: Palette.primary }]}>
              {liveMetrics.activeOrders}
            </Text>
            <Text style={styles.metricLabel}>Active orders</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push({ pathname: '/orders', params: { tab: 'completed' } })}
            style={({ pressed }) => [styles.metricTile, pressed && styles.metricTilePressed]}>
            <Text style={styles.metricNumber}>
              {liveMetrics.delivered}
            </Text>
            <Text style={styles.metricLabel}>Delivered</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push({ pathname: '/orders', params: { tab: 'assigned' } })}
            style={({ pressed }) => [styles.metricTile, pressed && styles.metricTilePressed]}>
            <Text style={styles.metricNumber}>{liveMetrics.orders}</Text>
            <Text style={styles.metricLabel}>Today’s orders</Text>
          </Pressable>
        </View>

        {/* Real-Time Mini Map Section Powered by Google Maps */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, Typography.h3]}>Live route radar</Text>
          <Text style={styles.sectionSubtitle}>
            {isLive ? `GPS Locked · ±${accuracy || 5}m` : 'Acquiring GPS fix...'}
          </Text>
        </View>

        <MiniMapView
          destination={activeAssignment?.kitchen?.name || 'Macra Ameerpet'}
          destinationAddress={kitchenToUse?.address || kitchenToUse?.location || 'Near AAA Mall Ameerpet'}
          currentLocationName={displayAddress || (suburb && city && suburb.toLowerCase() !== city.toLowerCase() ? `${suburb}, ${city}` : suburb || address || 'Current Location')}
          district={suburb ? suburb.toUpperCase() : 'AMEERPET'}
          targetCoords={kitchenToUse?.coordinates || { latitude: 17.437143, longitude: 78.446064 }}
          highlightZone={
            activeAssignment?.orders?.[0] && kitchenToUse
              ? getOrderZone(activeAssignment.orders[0], kitchenToUse)?.zoneNumber
              : null
          }
          style={styles.miniMapCard}
        />

        {/* Active Kitchen Section */}
        <View style={[styles.sectionHeaderRow, { marginTop: Spacing.lg }]}>
          <Text style={[styles.sectionTitle, Typography.h3]}>Active kitchen</Text>
          <Text style={styles.sectionSubtitle}>
            {activeAssignment
              ? `${kitchenToUse?.location || suburb || 'Local Zone'} · ${activeAssignment.orders?.length || 0} ${
                  activeAssignment.orders?.length === 1 ? 'order' : 'orders'
                }`
              : 'Waiting for assignment'}
          </Text>
        </View>

        {activeAssignment && kitchenToUse && (
          <Card variant="highlighted" padding="lg" style={styles.kitchenCard}>
            <View style={styles.cardTopRow}>
              <Text style={styles.assignmentId}>{activeAssignment.assignmentNumber}</Text>
              <Badge
                label={activeAssignment.status === 'assigned' ? 'ASSIGNED' : 'ACCEPTED'}
                variant={activeAssignment.status === 'assigned' ? 'assigned' : 'accepted'}
                size="sm"
              />
            </View>

            <Text style={[styles.kitchenName, Typography.h2]}>
              {kitchenToUse.name}
            </Text>
            <Pressable
              href={kitchenMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              accessibilityRole="link"
              role="link"
              onPress={handleOpenKitchenLocation}
              hitSlop={8}
              style={({ pressed }) => [
                styles.kitchenLocationPressable,
                pressed && styles.kitchenLocationPressed,
              ]}
              accessibilityLabel={`Open location of ${kitchenToUse.name} on Google Maps`}>
              <Icon name="map-pin" size={14} color={Palette.primary} />
              <Text style={styles.kitchenLocation}>
                {kitchenToUse.location || kitchenToUse.address || ''}
              </Text>
              <Text style={styles.arrowIcon}>↗</Text>
            </Pressable>

            <View style={styles.metaBadgeRow}>
              <Text style={styles.metaBadge}>
                {activeAssignment.orders?.length || 1} {(activeAssignment.orders?.length || 1) === 1 ? 'order' : 'orders'}
              </Text>
              {dynamicKitchenDistance !== null || dynamicKitchenEta !== null ? (
                <Text style={styles.metaBadge}>
                  {[
                    dynamicKitchenDistance !== null ? `${dynamicKitchenDistance} km` : null,
                    dynamicKitchenEta !== null ? `${dynamicKitchenEta} min` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}
              {activeAssignment.pickupDeadline ? (
                <Text style={styles.metaBadge}>Pickup by {activeAssignment.pickupDeadline}</Text>
              ) : null}
            </View>

            <View style={styles.divider} />

            {/* Grouped Orders List */}
            <View style={styles.ordersListContainer}>
              <Text style={styles.groupedHeading}>ORDERS IN THIS KITCHEN:</Text>
              {activeAssignment.orders.map((ord) => {
                const zone = getOrderZone(ord, kitchenToUse);
                return (
                  <View key={ord.id} style={styles.orderItemRow}>
                    <Text style={styles.orderBullet}>•</Text>
                    <Text style={styles.orderNumBold}>{ord.orderNumber}</Text>
                    <View
                      style={[
                        styles.orderZoneBadgeCompact,
                        { backgroundColor: zone.bgColor, borderColor: zone.borderColor },
                      ]}>
                      <Text style={[styles.orderZoneBadgeTextCompact, { color: zone.color }]}>
                        ◎ {zone.shortLabel}
                      </Text>
                    </View>
                    <Text style={styles.orderCustomer}>· {ord.customer.name}</Text>
                    <Text style={styles.orderPrice}>· {ord.payment?.method === 'cod' ? `COD ₹${ord.payment.amountToCollect}` : ord.payment?.amount != null ? `₹${ord.payment.amount}` : ''}</Text>
                  </View>
                );
              })}
            </View>

            {/* "Show orders" button with white text */}
            <View style={styles.cardActionRow}>
              <Button
                title="Show orders"
                size="lg"
                fullWidth
                onPress={() =>
                  router.push({
                    pathname: '/order-details',
                    params: { assignmentId: activeAssignment.id },
                  })
                }
              />
            </View>

            <Text style={styles.cardGuidance}>
              Collect ready orders from the kitchen counter before heading out.
            </Text>
          </Card>
        )}
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.massive,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  chatActiveDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.primary,
    borderWidth: 1.5,
    borderColor: Palette.white,
  },
  bellBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    color: Palette.white,
    fontSize: 9,
    fontWeight: '800',
  },
  toast: {
    backgroundColor: Palette.ink,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: Radius.md,
    marginBottom: Spacing.md,
  },
  toastText: {
    color: Palette.white,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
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
  telemetryDotSearching: {
    backgroundColor: '#F59E0B',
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
  greetingCard: {
    marginBottom: Spacing.lg,
  },
  greetingTopRow: {
    marginBottom: Spacing.xs,
  },
  welcomeText: {
    color: Palette.ink,
  },
  shiftContextText: {
    color: Palette.muted,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.line,
    marginVertical: Spacing.md,
  },
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customSwitchTrack: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 2,
    justifyContent: 'center',
  },
  customSwitchThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Palette.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.18,
    shadowRadius: 2,
    elevation: 3,
  },
  customSwitchThumbOn: {
    alignSelf: 'flex-end',
  },
  customSwitchThumbOff: {
    alignSelf: 'flex-start',
  },
  availabilityTextCol: {
    flex: 1,
  },
  statusPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  statusPillDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusPillLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  availabilityHelper: {
    ...Typography.caption,
    color: Palette.muted,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  metricTile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  metricTilePressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  metricNumber: {
    fontSize: 26,
    fontWeight: '800',
    color: Palette.ink,
    marginBottom: 2,
  },
  metricLabel: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    color: Palette.ink,
  },
  sectionSubtitle: {
    ...Typography.caption,
    color: Palette.muted,
  },
  miniMapCard: {
    marginBottom: Spacing.sm,
  },
  kitchenCard: {
    marginBottom: Spacing.xl,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  assignmentId: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.primary,
    letterSpacing: 0.6,
  },
  kitchenName: {
    color: Palette.ink,
  },
  kitchenLocationPressable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    marginBottom: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#FCE7F3', // Soft pink background matching Option 3 (Soft Background Link)
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 43, 133, 0.15)',
  },
  kitchenLocationPressed: {
    opacity: 0.85,
    backgroundColor: '#FBCFE8',
  },
  kitchenLocation: {
    color: '#0F172A',
    fontWeight: '600',
    fontSize: 13,
    letterSpacing: -0.1,
  },
  arrowIcon: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.primary,
    marginLeft: 2,
    lineHeight: 15,
  },
  metaBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    flexWrap: 'wrap',
  },
  metaBadge: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#334155',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  ordersListContainer: {
    backgroundColor: '#FAFCFA',
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  groupedHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: Palette.muted,
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  orderItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  orderBullet: {
    color: Palette.primary,
    fontWeight: '800',
  },
  orderNumBold: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  orderZoneBadgeCompact: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radius.xs,
    borderWidth: 1,
    marginLeft: 3,
    marginRight: 2,
  },
  orderZoneBadgeTextCompact: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  orderCustomer: {
    fontSize: 13,
    color: Palette.ink,
  },
  orderPrice: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.primary,
  },
  cardActionRow: {
    marginBottom: 8,
  },
  cardGuidance: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
  },
});
