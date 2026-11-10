import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  Badge,
  Button,
  Card,
  Header,
  Icon,
  LoadingIndicator,
  ResponsiveContainer,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { mockRider } from '@/services/mockData';
import { OrdersService } from '@/services/ordersService';

export default function DashboardScreen() {
  const router = useRouter();
  const { rider } = useAuth();

  const [activeAssignment, setActiveAssignment] = useState(null);
  const [isOnline, setIsOnline] = useState(true);
  const [loading, setLoading] = useState(true);
  const [statusToast, setStatusToast] = useState('');

  const currentRider = rider || mockRider;

  useEffect(() => {
    loadAssignment();
  }, []);

  const loadAssignment = async () => {
    setLoading(true);
    const all = await OrdersService.getAssignments();
    setActiveAssignment(all[0] || null);
    setLoading(false);
  };

  const toggleAvailability = (val) => {
    setIsOnline(val);
    setStatusToast(val ? 'Shift active · Ready for assignments' : 'Shift paused · Status offline');
    setTimeout(() => setStatusToast(''), 2500);
  };

  if (loading) {
    return (
      <ResponsiveContainer>
        <LoadingIndicator message="Initializing shift console..." fullScreen />
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          title="Shift overview"
          subtitle={`${currentRider.serviceZone} · ${currentRider.city}`}
          rightAction={
            <View style={styles.headerRightActions}>
              {/* Chat Button with unread dot */}
              <Pressable
                onPress={() => router.push('/chat')}
                hitSlop={10}
                style={styles.headerCircleBtn}
                accessibilityRole="button"
                accessibilityLabel="Open customer & dispatch chat">
                <Icon name="chat" size={18} color={Palette.ink} />
                <View style={styles.chatActiveDot} />
              </Pressable>

              {/* Notifications Button */}
              <Pressable
                onPress={() => router.push('/notifications')}
                hitSlop={10}
                style={styles.headerCircleBtn}
                accessibilityRole="button"
                accessibilityLabel="Notifications">
                <Icon name="bell" size={18} color={Palette.ink} />
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>2</Text>
                </View>
              </Pressable>
            </View>
          }
        />
      }>
      <View style={styles.content}>
        {/* Status Toast Notification */}
        {statusToast ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{statusToast}</Text>
          </View>
        ) : null}

        {/* Shift Status & Availability Card */}
        <Card variant="flat" padding="md" style={styles.partnerStatusCard}>
          <View style={styles.partnerRow}>
            <View style={styles.avatarMini}>
              <Text style={styles.avatarMiniText}>{currentRider.initials || 'AR'}</Text>
            </View>
            <View style={styles.partnerInfoCol}>
              <Text style={[styles.partnerName, Typography.bodyBold]}>{currentRider.name}</Text>
              <Text style={[styles.partnerSub, Typography.caption]}>
                DL-04-2021-0891 · {currentRider.shiftDate}
              </Text>
            </View>

            {/* Custom interactive toggle switch */}
            <Pressable
              onPress={() => toggleAvailability(!isOnline)}
              hitSlop={8}
              style={[
                styles.customSwitchTrack,
                { backgroundColor: isOnline ? Palette.emerald600 : Palette.slate300 },
              ]}
              accessibilityRole="switch"
              accessibilityState={{ checked: isOnline }}
              accessibilityLabel="Partner availability toggle">
              <View
                style={[
                  styles.customSwitchThumb,
                  isOnline ? styles.customSwitchThumbOn : styles.customSwitchThumbOff,
                ]}
              />
            </Pressable>
          </View>

          <View style={styles.availabilityStatusRow}>
            <View
              style={[
                styles.statusPillDot,
                { backgroundColor: isOnline ? Palette.emerald600 : Palette.slate400 },
              ]}
            />
            <Text style={styles.statusPillLabel}>
              {isOnline ? 'Online · Receiving orders in your zone' : 'Offline · Shift currently paused'}
            </Text>
          </View>
        </Card>

        {/* Shift Metrics Grid */}
        <View style={styles.metricsGrid}>
          {/* 1. Active orders */}
          <Pressable
            onPress={() => router.push({ pathname: '/orders', params: { tab: 'assigned' } })}
            style={({ pressed }) => [styles.metricTile, pressed && styles.metricTilePressed]}>
            <Text style={[styles.metricNumber, { color: Palette.accent }]}>
              {currentRider.todayMetrics.activeOrders}
            </Text>
            <Text style={styles.metricLabel}>Active orders</Text>
          </Pressable>

          {/* 2. Delivered */}
          <Pressable
            onPress={() => router.push({ pathname: '/orders', params: { tab: 'completed' } })}
            style={({ pressed }) => [styles.metricTile, pressed && styles.metricTilePressed]}>
            <Text style={styles.metricNumber}>
              {currentRider.todayMetrics.delivered}
            </Text>
            <Text style={styles.metricLabel}>Delivered</Text>
          </Pressable>

          {/* 3. Today's orders */}
          <Pressable
            onPress={() => router.push({ pathname: '/orders', params: { tab: 'assigned' } })}
            style={({ pressed }) => [styles.metricTile, pressed && styles.metricTilePressed]}>
            <Text style={styles.metricNumber}>{currentRider.todayMetrics.orders}</Text>
            <Text style={styles.metricLabel}>Today’s trips</Text>
          </Pressable>
        </View>

        {/* Active Kitchen Section */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, Typography.h3]}>Active pickup</Text>
          <Text style={styles.sectionSubtitle}>1 pending assignment</Text>
        </View>

        {activeAssignment ? (
          <Card variant="flat" padding="lg" style={styles.kitchenCard}>
            <View style={styles.cardTopRow}>
              <Text style={styles.assignmentId}>{activeAssignment.assignmentNumber}</Text>
              <Badge
                label={activeAssignment.status === 'assigned' ? 'Assigned' : 'Accepted'}
                variant={activeAssignment.status === 'assigned' ? 'assigned' : 'accepted'}
                size="sm"
              />
            </View>

            <Text style={[styles.kitchenName, Typography.h2]}>
              {activeAssignment.kitchen.name}
            </Text>

            <View style={styles.locationRow}>
              <Icon name="map-pin" size={15} color={Palette.muted} />
              <Text style={[styles.kitchenLocation, Typography.caption]}>
                {activeAssignment.kitchen.location}
              </Text>
            </View>

            <View style={styles.metaBadgeRow}>
              <Text style={styles.metaBadge}>2 orders · 2 customer stops</Text>
              <Text style={styles.metaBadge}>Pickup by {activeAssignment.pickupDeadline}</Text>
            </View>

            <View style={styles.divider} />

            {/* Grouped Orders List */}
            <View style={styles.ordersListContainer}>
              <Text style={styles.groupedHeading}>Orders to collect (2)</Text>
              {activeAssignment.orders.map((ord) => (
                <View key={ord.id} style={styles.orderItemRow}>
                  <Text style={styles.orderNumBold}>{ord.orderNumber}</Text>
                  <Text style={styles.orderCustomer}>· {ord.customer.name}</Text>
                  <Text style={styles.orderPrice}>· ₹{ord.payment.amount}</Text>
                </View>
              ))}
            </View>

            <View style={styles.cardActionRow}>
              <Button
                title="Review orders & pickup"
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
              Collect ready sealed bags from the kitchen counter before departing.
            </Text>
          </Card>
        ) : null}
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.massive,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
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
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Palette.accent,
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
    backgroundColor: Palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  bellBadgeText: {
    fontSize: 9,
    fontWeight: '600',
    color: Palette.white,
  },
  toast: {
    backgroundColor: Palette.slate900,
    borderRadius: Radius.md,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: Spacing.md,
    alignItems: 'center',
  },
  toastText: {
    color: Palette.white,
    fontSize: 12,
    fontWeight: '500',
  },
  partnerStatusCard: {
    marginBottom: Spacing.md,
  },
  partnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  avatarMini: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Palette.slate900,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMiniText: {
    color: Palette.white,
    fontWeight: '600',
    fontSize: 13,
  },
  partnerInfoCol: {
    flex: 1,
    marginLeft: 10,
  },
  partnerName: {
    color: Palette.ink,
  },
  partnerSub: {
    color: Palette.muted,
    marginTop: 1,
  },
  customSwitchTrack: {
    width: 44,
    height: 24,
    borderRadius: 12,
    padding: 2,
    justifyContent: 'center',
  },
  customSwitchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Palette.white,
  },
  customSwitchThumbOn: {
    alignSelf: 'flex-end',
  },
  customSwitchThumbOff: {
    alignSelf: 'flex-start',
  },
  availabilityStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
  },
  statusPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusPillLabel: {
    fontSize: 12,
    color: Palette.muted,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Spacing.lg,
  },
  metricTile: {
    flex: 1,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.md,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  metricTilePressed: {
    backgroundColor: Palette.slate50,
  },
  metricNumber: {
    fontSize: 22,
    fontWeight: '600',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
    marginBottom: 2,
  },
  metricLabel: {
    fontSize: 11,
    color: Palette.muted,
    fontWeight: '500',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    color: Palette.ink,
  },
  sectionSubtitle: {
    ...Typography.caption,
    color: Palette.muted,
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
    fontWeight: '600',
    color: Palette.muted,
    fontVariant: ['tabular-nums'],
  },
  kitchenName: {
    color: Palette.ink,
    marginBottom: 4,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 10,
  },
  kitchenLocation: {
    color: Palette.muted,
  },
  metaBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaBadge: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.slate700,
    backgroundColor: Palette.slate100,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.line,
    marginVertical: Spacing.md,
  },
  ordersListContainer: {
    marginBottom: Spacing.md,
  },
  groupedHeading: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.muted,
    marginBottom: 6,
  },
  orderItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
  },
  orderNumBold: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  orderCustomer: {
    fontSize: 13,
    color: Palette.slate700,
  },
  orderPrice: {
    fontSize: 13,
    color: Palette.muted,
    fontVariant: ['tabular-nums'],
  },
  cardActionRow: {
    marginTop: Spacing.sm,
  },
  cardGuidance: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: 8,
  },
});
