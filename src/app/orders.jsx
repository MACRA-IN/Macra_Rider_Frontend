import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Badge,
  Button,
  Card,
  EmptyState,
  Header,
  Icon,
  LoadingIndicator,
  ResponsiveContainer,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useCompletedDeliveries } from '@/hooks/useCompletedDeliveries';
import { OrdersService } from '@/services/ordersService';
import { getOrderZone } from '@/services/zoneService';

const TABS = [
  { id: 'assigned', label: 'Assigned', count: '2 orders' },
  { id: 'accepted', label: 'Accepted', count: '0 orders' },
  { id: 'ongoing', label: 'Ongoing', count: '0 orders' },
  { id: 'completed', label: 'Completed', count: '6 orders' },
];

export default function OrdersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const bottomBarPadding = Math.max(insets.bottom, 10) + 68;

  const [activeTab, setActiveTab] = useState(params.tab || 'assigned');
  const [assignments, setAssignments] = useState(() => OrdersService.getCachedAssignments());
  const completed = useCompletedDeliveries();
  const ordersIn = (status) =>
    assignments
      .filter((a) => (a.status || '').toLowerCase() === status)
      .reduce((sum, a) => sum + (a.orders?.length || 0), 0);
  const tabCount = (id) => {
    const n = id === 'completed' ? completed.deliveredOrders : ordersIn(id);
    return `${n} ${n === 1 ? 'order' : 'orders'}`;
  };
  const [loading, setLoading] = useState(() => {
    const cached = OrdersService.getCachedAssignments();
    return !(cached && cached.length > 0);
  });

  useEffect(() => {
    if (params.tab) {
      setActiveTab(params.tab);
    }
  }, [params.tab]);

  const loadData = async () => {
    if (assignments.length === 0) {
      setLoading(true);
    }
    try {
      const data = await OrdersService.getAssignments();
      setAssignments(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAcceptAssignment = async (assignmentId) => {
    try {
      await OrdersService.acceptAssignment(assignmentId);
    } catch (err) {
      alert(err?.message || 'Could not accept this assignment. Try again.');
      loadData();
      return;
    }
    router.push({
      pathname: '/order-details',
      params: { assignmentId },
    });
  };

  const activeAssignment = assignments[0];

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

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          stage="05 / 12 · RIDER JOURNEY"
          title="Orders"
          subtitle="8 orders today, grouped into 4 kitchen assignments. 1 assignment needs your attention."
        />
      }
      footer={
        activeTab === 'assigned' && activeAssignment ? (
          <View style={[styles.footerContainer, { paddingBottom: bottomBarPadding }]}>
            <Button
              title="Accept assignment · 2 orders"
              onPress={() => handleAcceptAssignment(activeAssignment.id)}
              size="lg"
              fullWidth
            />
            <Text style={styles.groupGuidance}>Accept once. Collect both orders together.</Text>
          </View>
        ) : null
      }>
      <View style={styles.content}>
        {/* Horizontal Filter Tabs */}
        <View style={styles.tabsContainer}>
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={[styles.tabButton, isSelected && styles.tabButtonActive]}>
                <Text style={[styles.tabLabel, isSelected && styles.tabLabelActive]}>
                  {tab.label}
                </Text>
                <Text style={[styles.tabCount, isSelected && styles.tabCountActive]}>
                  {tabCount(tab.id)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <LoadingIndicator message="Loading orders..." />
        ) : activeTab === 'completed' ? (
          /* Completed Orders List */
          <View style={styles.completedSection}>
            <Text style={styles.countExplainer}>
              {completed.deliveredOrders} delivered orders · {completed.items.length} kitchen assignments
            </Text>
            {completed.items.length === 0 && !completed.loading ? (
              <Text style={styles.countExplainer}>{completed.error || 'No completed deliveries yet.'}</Text>
            ) : null}
            {completed.items.map((comp) => (
              <Card key={comp.id} variant="flat" padding="md" style={styles.completedCard}>
                <View style={styles.completedTopRow}>
                  <Text style={styles.completedId}>{comp.id}</Text>
                  <Badge label="DELIVERED" variant="completed" size="sm" />
                </View>
                <Text style={[styles.completedKitchen, Typography.bodyBold]}>{comp.kitchen}</Text>
                <Text style={[styles.completedMeta, Typography.caption]}>
                  {comp.ordersCount} orders · {comp.orderIds.join(', ')} · Completed {comp.completedAt}
                </Text>
                <Text style={styles.completedEarnings}>+₹{comp.earnings} earned</Text>
              </Card>
            ))}
          </View>
        ) : activeTab === 'assigned' && activeAssignment ? (
          /* Assigned Batched Kitchen Card */
          <View>
            <Text style={styles.countExplainer}>
              {activeAssignment.orders?.length || 0} assigned orders · 1 kitchen assignment
            </Text>

            <Card variant="highlighted" padding="lg" style={styles.assignmentCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.assignmentTag}>{activeAssignment.assignmentNumber}</Text>
                <Badge label="ASSIGNED" variant="assigned" size="sm" />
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
                <Icon name="map-pin" size={14} color={Palette.primary} />
                <Text style={styles.kitchenAddress}>
                  {activeAssignment.kitchen.location}
                </Text>
                <Text style={styles.arrowIcon}>↗</Text>
              </Pressable>

              <View style={styles.assignmentDetailsBadgeRow}>
                <Text style={styles.detailsBadge}>2 orders · 2 stops</Text>
                <Text style={styles.detailsBadge}>Pickup by {activeAssignment.pickupDeadline}</Text>
              </View>

              <View style={styles.divider} />

              {/* Individual Orders Detail within this Assignment */}
              <View style={styles.ordersListBlock}>
                {activeAssignment.orders.map((ord) => {
                  const zone = getOrderZone(ord, activeAssignment.kitchen);
                  return (
                    <View key={ord.id} style={styles.orderCardItem}>
                      <View style={styles.orderTopRow}>
                        <View style={styles.orderTopLeft}>
                          <View style={styles.orderIdBadge}>
                            <Text style={styles.orderIdText}>{ord.orderNumber}</Text>
                          </View>
                          <View style={styles.stopSeqBadge}>
                            <Text style={styles.stopSeqText}>Stop {ord.stopSequence}</Text>
                          </View>
                        </View>
                        <Badge label="ASSIGNED" variant="assigned" size="sm" />
                      </View>

                      {zone && (
                        <View
                          style={[
                            styles.orderZoneBadgeCompact,
                            { backgroundColor: zone.bgColor, borderColor: zone.borderColor },
                          ]}>
                          <Text style={[styles.orderZoneBadgeTextCompact, { color: zone.color }]}>
                            ◎ {zone.badgeText}
                          </Text>
                        </View>
                      )}

                      <View style={styles.customerRow}>
                        <View style={styles.customerAvatar}>
                          <Text style={styles.customerAvatarText}>{ord.customer.initials}</Text>
                        </View>
                        <View style={styles.customerInfoCol}>
                          <Text style={[styles.customerName, Typography.bodyBold]}>
                            {ord.customer.name}
                          </Text>
                          <Text style={styles.orderMetaText}>
                            {ord.items.length} items · ₹{ord.payment.amount} · Paid online
                          </Text>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>

            </Card>
          </View>
        ) : (
          <EmptyState
            title={`No ${activeTab} orders`}
            description="You have no orders currently in this tab status."
          />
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
  tabsContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Spacing.md,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
    alignItems: 'center',
  },
  tabButtonActive: {
    borderColor: Palette.primary,
    backgroundColor: Palette.pastelPetal,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.ink,
  },
  tabLabelActive: {
    color: Palette.primary,
  },
  tabCount: {
    fontSize: 10,
    color: Palette.muted,
    marginTop: 1,
  },
  tabCountActive: {
    color: Palette.primary,
    fontWeight: '700',
  },
  countExplainer: {
    ...Typography.caption,
    color: Palette.muted,
    marginBottom: Spacing.sm,
  },
  assignmentCard: {
    marginBottom: Spacing.xl,
    overflow: 'hidden',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  assignmentTag: {
    fontSize: 11,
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
    backgroundColor: '#FCE7F3',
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
  kitchenAddress: {
    color: '#0F172A',
    fontWeight: '600',
    fontSize: 13,
  },
  arrowIcon: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.primary,
    marginLeft: 2,
    lineHeight: 15,
  },
  assignmentDetailsBadgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    flexWrap: 'wrap',
  },
  detailsBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.ink,
    backgroundColor: '#F3F6F4',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.line,
    marginVertical: Spacing.md,
  },
  ordersListBlock: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  orderCardItem: {
    backgroundColor: '#FAFCFA',
    borderRadius: Radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: Palette.line,
    gap: 8,
  },
  orderTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  orderTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stopSeqBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.xs,
  },
  stopSeqText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  orderIdBadge: {
    backgroundColor: Palette.white,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  orderZoneBadgeCompact: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.xs,
    borderWidth: 1,
    marginBottom: 2,
  },
  orderZoneBadgeTextCompact: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  orderIdText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.ink,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  customerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerAvatarText: {
    color: Palette.white,
    fontWeight: '700',
    fontSize: 12,
  },
  customerInfoCol: {
    flex: 1,
  },
  customerName: {
    color: Palette.ink,
    fontSize: 14,
  },
  orderMetaText: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 1,
  },
  footerContainer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    backgroundColor: Palette.white,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
    shadowColor: '#17191C',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 8,
  },
  groupGuidance: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: 6,
  },
  completedSection: {
    gap: Spacing.sm,
  },
  completedCard: {
    marginBottom: Spacing.xs,
  },
  completedTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  completedId: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.muted,
  },
  completedKitchen: {
    color: Palette.ink,
  },
  completedMeta: {
    color: Palette.muted,
    marginTop: 2,
  },
  completedEarnings: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.primary,
    marginTop: 4,
  },
});
