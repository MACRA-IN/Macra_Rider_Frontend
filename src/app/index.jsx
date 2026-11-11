import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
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
import { useRealtimeLocation } from '@/hooks/useRealtimeLocation';
import { LocationService } from '@/services/locationService';
import { mockRider } from '@/services/mockData';
import { NotificationService } from '@/services/notificationService';
import { OrdersService } from '@/services/ordersService';

export default function DashboardScreen() {
  const router = useRouter();
  const { isAuthenticated, hasSeenSplash, rider } = useAuth();

  const [activeAssignment, setActiveAssignment] = useState(null);
  const [isOnline, setIsOnline] = useState(true);
  const [loading, setLoading] = useState(true);
  const [statusToast, setStatusToast] = useState('');
  const [showLocationModal, setShowLocationModal] = useState(false);

  const { coords, accuracy, isLive, network, address, getDistanceTo, getEtaTo } = useRealtimeLocation();
  const currentRider = rider || mockRider;

  useEffect(() => {
    loadAssignment();
    checkLocationPermission();
  }, []);

  const checkLocationPermission = async () => {
    const perm = await LocationService.checkPermissions();
    if (!perm.granted) {
      setShowLocationModal(true);
    }
  };

  const loadAssignment = async () => {
    setLoading(true);
    const all = await OrdersService.getAssignments();
    setActiveAssignment(all[0] || null);
    setLoading(false);
  };

  const toggleAvailability = (val) => {
    setIsOnline(val);
    setStatusToast(val ? 'You’re online · Ready for assignments' : 'You’re offline · Shift paused');
    setTimeout(() => setStatusToast(''), 2500);

    NotificationService.sendNotification({
      title: val ? '🟢 Shift Online' : '⏸️ Shift Paused',
      body: val
        ? 'Real-time GPS tracking active. Ready for Indiranagar assignments.'
        : 'Shift paused. Location updates set to standby.',
      data: { isOnline: val },
    }).catch(() => {});
  };

  const kitchenMapUrl = activeAssignment?.kitchen
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${activeAssignment.kitchen.name}, ${activeAssignment.kitchen.address || activeAssignment.kitchen.location || '12th Main Road, Indiranagar, Bengaluru'}`)}`
    : '#';

  const handleOpenKitchenLocation = () => {
    if (!activeAssignment?.kitchen) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(kitchenMapUrl, '_blank');
    } else {
      Linking.openURL(kitchenMapUrl).catch(() => {
        alert(`Opening navigation to ${activeAssignment.kitchen.name}: ${activeAssignment.kitchen.location}`);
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
        <LoadingIndicator message="Initializing Rider Session..." fullScreen />
      </ResponsiveContainer>
    );
  }

  // Live dynamic metrics to kitchen
  const dynamicKitchenDistance = activeAssignment?.kitchen?.coordinates && coords
    ? getDistanceTo(activeAssignment.kitchen.coordinates.latitude, activeAssignment.kitchen.coordinates.longitude)
    : activeAssignment?.distanceKm || 1.8;

  const dynamicKitchenEta = activeAssignment?.kitchen?.coordinates && coords
    ? getEtaTo(activeAssignment.kitchen.coordinates.latitude, activeAssignment.kitchen.coordinates.longitude)
    : activeAssignment?.etaMinutes || 6;

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          stage="04 / 12 · RIDER JOURNEY"
          title="Your shift"
          subtitle="Everything you need for a smooth shift, in one place."
          rightAction={
            /* Point 9 & 10: Only Chat and Notifications in top header */
            <View style={styles.headerRightActions}>
              {/* Chat Button with unread dot */}
              <Pressable
                onPress={() => router.push('/chat')}
                hitSlop={10}
                style={styles.headerCircleBtn}
                accessibilityRole="button"
                accessibilityLabel="Open customer & dispatch chat">
                <Icon name="chat" size={20} color={Palette.ink} />
                <View style={styles.chatActiveDot} />
              </Pressable>

              {/* Notifications Button */}
              <Pressable
                onPress={() => router.push('/notifications')}
                hitSlop={10}
                style={styles.headerCircleBtn}
                accessibilityRole="button"
                accessibilityLabel="Notifications">
                <Icon name="bell" size={20} color={Palette.ink} />
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>2</Text>
                </View>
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

        {/* Real-time GPS & Network Telemetry Pill (Tap to re-verify location permissions) */}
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
              {network?.details || 'Online'}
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
              {currentRider.serviceZone}, {currentRider.city} · {currentRider.shiftDate}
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

            {/* Custom interactive toggle without browser/native green tints */}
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

        {/* Interactive Shift Metrics Grid: 1. Active orders, 2. Delivered, 3. Today's orders */}
        <View style={styles.metricsGrid}>
          {/* 1. Active orders -> Navigates to assigned tab */}
          <Pressable
            onPress={() => router.push({ pathname: '/orders', params: { tab: 'assigned' } })}
            style={({ pressed }) => [styles.metricTile, pressed && styles.metricTilePressed]}>
            <Text style={[styles.metricNumber, { color: Palette.primary }]}>
              {currentRider.todayMetrics.activeOrders}
            </Text>
            <Text style={styles.metricLabel}>Active orders</Text>
          </Pressable>

          {/* 2. Delivered -> Navigates to completed tab */}
          <Pressable
            onPress={() => router.push({ pathname: '/orders', params: { tab: 'completed' } })}
            style={({ pressed }) => [styles.metricTile, pressed && styles.metricTilePressed]}>
            <Text style={styles.metricNumber}>
              {currentRider.todayMetrics.delivered}
            </Text>
            <Text style={styles.metricLabel}>Delivered</Text>
          </Pressable>

          {/* 3. Today's orders -> Navigates to all orders */}
          <Pressable
            onPress={() => router.push({ pathname: '/orders', params: { tab: 'assigned' } })}
            style={({ pressed }) => [styles.metricTile, pressed && styles.metricTilePressed]}>
            <Text style={styles.metricNumber}>{currentRider.todayMetrics.orders}</Text>
            <Text style={styles.metricLabel}>Today’s orders</Text>
          </Pressable>
        </View>

        {/* Real-Time Mini Map Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, Typography.h3]}>Live route radar</Text>
          <Text style={styles.sectionSubtitle}>
            {isLive ? `GPS Locked · ±${accuracy || 5}m` : 'Acquiring GPS fix...'}
          </Text>
        </View>

        <MiniMapView
          destination={activeAssignment?.kitchen?.name || 'Green Table Kitchen'}
          district={activeAssignment?.kitchen?.location?.split(',')?.[1]?.trim()?.toUpperCase() || 'INDIRANAGAR'}
          targetCoords={activeAssignment?.kitchen?.coordinates || { latitude: 12.9784, longitude: 77.6408 }}
          style={styles.miniMapCard}
        />

        {/* Active Kitchen Section */}
        <View style={[styles.sectionHeaderRow, { marginTop: Spacing.lg }]}>
          <Text style={[styles.sectionTitle, Typography.h3]}>Active kitchen</Text>
          <Text style={styles.sectionSubtitle}>
            {activeAssignment?.kitchen?.location || 'Indiranagar'} · 2 orders
          </Text>
        </View>

        {activeAssignment && (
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
              {activeAssignment.kitchen.name}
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
              accessibilityLabel={`Open location of ${activeAssignment.kitchen.name} on map`}>
              <Icon name="map-pin" size={15} color={Palette.primary} />
              <Text style={[styles.kitchenLocation, Typography.caption]}>
                {activeAssignment.kitchen.location}
              </Text>
              <View style={styles.arrowButton}>
                <Text style={styles.arrowIcon}>↗</Text>
              </View>
            </Pressable>

            <View style={styles.metaBadgeRow}>
              <Text style={styles.metaBadge}>2 orders · 2 stops</Text>
              <Text style={styles.metaBadge}>
                {dynamicKitchenDistance !== null ? `${dynamicKitchenDistance} km` : '1.8 km'} · {dynamicKitchenEta !== null ? `${dynamicKitchenEta} min` : '6 min'}
              </Text>
              <Text style={styles.metaBadge}>Pickup by {activeAssignment.pickupDeadline}</Text>
            </View>

            <View style={styles.divider} />

            {/* Grouped Orders List */}
            <View style={styles.ordersListContainer}>
              <Text style={styles.groupedHeading}>ORDERS IN THIS KITCHEN:</Text>
              {activeAssignment.orders.map((ord) => (
                <View key={ord.id} style={styles.orderItemRow}>
                  <Text style={styles.orderBullet}>•</Text>
                  <Text style={styles.orderNumBold}>{ord.orderNumber}</Text>
                  <Text style={styles.orderCustomer}>· {ord.customer.name}</Text>
                  <Text style={styles.orderPrice}>· ₹{ord.payment.amount}</Text>
                </View>
              ))}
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
    gap: 4,
    marginTop: 4,
    alignSelf: 'flex-start',
    paddingVertical: 2,
    paddingHorizontal: 4,
    borderRadius: Radius.xs,
  },
  kitchenLocationPressed: {
    opacity: 0.7,
    backgroundColor: Palette.pastelPetal,
  },
  kitchenLocation: {
    color: Palette.ink,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  arrowButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Palette.pastelPetal,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  arrowIcon: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.primary,
    lineHeight: 14,
  },
  metaBadgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  metaBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.ink,
    backgroundColor: '#F3F6F4',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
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
