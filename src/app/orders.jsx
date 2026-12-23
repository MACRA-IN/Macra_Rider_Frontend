import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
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
  RiderSkeleton,
} from '@/components/ui';
import { Palette, zoneColor } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useCompletedDeliveries } from '@/hooks/useCompletedDeliveries';
import { OrdersService } from '@/services/ordersService';
import { onRiderSocketReconnect, subscribeRiderSocket } from '@/services/socketClient';
import { getOrderZone } from '@/services/zoneService';

const TABS = [
  { id: 'assigned', label: 'Assigned' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'ongoing', label: 'Ongoing' },
  { id: 'completed', label: 'Completed' },
];

const TAB_STATUSES = {
  assigned: ['assigned'],
  accepted: ['accepted', 'arrived_at_kitchen'],
  ongoing: ['picked_up', 'out_for_delivery', 'ongoing'],
  completed: ['completed', 'delivered'],
};

export default function OrdersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const bottomBarPadding = Math.max(insets.bottom, 10) + 68;

  const [activeTab, setActiveTab] = useState(params.tab || 'assigned');
  const [assignments, setAssignments] = useState(() => OrdersService.getCachedAssignments());
  const completed = useCompletedDeliveries();
  const ordersIn = (tabId) => {
    const allowed = TAB_STATUSES[tabId] || [];
    return assignments
      .filter((a) => allowed.includes((a.status || '').toLowerCase()))
      .reduce((sum, a) => sum + (a.orders?.length || 0), 0);
  };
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

  const loadData = useCallback(async () => {
    setLoading((prev) => (assignments.length === 0 ? true : prev));
    try {
      const data = await OrdersService.getAssignments();
      setAssignments(data);
    } finally {
      setLoading(false);
    }
  }, [assignments.length]);

  const refreshAll = useCallback(() => {
    loadData();
    completed.refresh?.();
  }, [loadData, completed.refresh]);

  useEffect(() => {
    loadData();
    const offs = [
      subscribeRiderSocket('assignment:assigned', refreshAll),
      subscribeRiderSocket('assignment:order_ready', refreshAll),
      subscribeRiderSocket('assignment:updated', refreshAll),
      subscribeRiderSocket('assignment:order_cancelled', refreshAll),
      onRiderSocketReconnect(refreshAll),
    ];
    if (typeof window !== 'undefined') {
      window.addEventListener('macra:rider-refresh', refreshAll);
      return () => {
        offs.forEach((off) => off());
        window.removeEventListener('macra:rider-refresh', refreshAll);
      };
    }
    return () => offs.forEach((off) => off());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
      completed.refresh?.();
    }, [loadData, completed.refresh])
  );

  const acceptingRef = React.useRef(false);
  const [acceptingId, setAcceptingId] = React.useState(null);

  const handleAcceptAssignment = async (assignmentId) => {
    if (acceptingRef.current) return;
    acceptingRef.current = true;
    setAcceptingId(assignmentId);
    try {
      await OrdersService.acceptAssignment(assignmentId);
    } catch (err) {
      alert(err?.message || 'Could not accept this assignment. Try again.');
      loadData();
      return;
    } finally {
      acceptingRef.current = false;
      setAcceptingId(null);
    }
    router.push({
      pathname: '/order-details',
      params: { assignmentId },
    });
  };

  const filteredAssignments = assignments.filter((a) =>
    (TAB_STATUSES[activeTab] || []).includes((a.status || '').toLowerCase())
  );
  const activeAssignment = activeTab === 'assigned' ? filteredAssignments[0] || null : null;
  const activeOrderCount = activeAssignment?.orders?.length || 0;
  const pendingCount = ordersIn('assigned');

  const kitchenMapUrl = activeAssignment?.kitchen?.coordinates
    ? `https://www.google.com/maps/search/?api=1&query=${activeAssignment.kitchen.coordinates.latitude},${activeAssignment.kitchen.coordinates.longitude}`
    : activeAssignment?.kitchen
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          [activeAssignment.kitchen.name || 'Kitchen', activeAssignment.kitchen.address || activeAssignment.kitchen.location].filter(Boolean).join(', ')
        )}`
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
          title="Orders"
          subtitle={
            pendingCount > 0
              ? `${pendingCount} assigned ${pendingCount === 1 ? 'order' : 'orders'} waiting for acceptance.`
              : 'View your assigned, accepted, ongoing, and completed deliveries.'
          }
          onRefresh={() => {
            loadData();
            completed.refresh?.();
          }}
        />
      }
      footer={
        activeTab === 'assigned' && filteredAssignments.length === 1 && activeAssignment ? (
          <View style={[styles.footerContainer, { paddingBottom: bottomBarPadding }]}>
            <Button
              title={`Accept assignment · ${activeOrderCount} ${activeOrderCount === 1 ? 'order' : 'orders'}`}
              onPress={() => handleAcceptAssignment(activeAssignment.id)}
              size="lg"
              fullWidth
            />
            <Text style={styles.groupGuidance}>
              {activeOrderCount > 1
                ? 'Accept once. Collect all orders in this run together.'
                : 'Accept assignment to head to the kitchen for pickup.'}
            </Text>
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
                onPress={() => {
                  setActiveTab(tab.id);
                  if (tab.id === 'completed') completed.refresh?.();
                }}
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

        {(activeTab === 'completed' ? completed.loading && completed.items.length === 0 : loading) ? (
          <RiderSkeleton variant="list" />
        ) : activeTab === 'completed' ? (
          /* Completed Orders List */
          <View style={styles.completedSection}>
            <Text style={styles.countExplainer}>
              {completed.todayOrders} today · {completed.deliveredOrders} total delivered ({completed.items.length} {completed.items.length === 1 ? 'trip' : 'trips'})
            </Text>
            {completed.items.length === 0 && !completed.loading ? (
              <Text style={styles.countExplainer}>{completed.error || 'No completed deliveries yet.'}</Text>
            ) : null}
            {completed.items.map((comp) => (
              <Card key={comp.id} variant="flat" padding="md" style={styles.completedCard}>
                <View style={styles.completedTopRow}>
                  <Text style={styles.completedId}>{comp.id}</Text>
                  <Badge label={comp.isToday ? 'DELIVERED TODAY' : 'DELIVERED'} variant="completed" size="sm" />
                </View>
                <Text style={[styles.completedKitchen, Typography.bodyBold]}>{comp.kitchen}</Text>
                <Text style={[styles.completedMeta, Typography.caption]}>
                  {comp.ordersCount} {comp.ordersCount === 1 ? 'order' : 'orders'} · {comp.orderIds.join(', ')}
                  {comp.customerNames?.length ? ` · ${comp.customerNames.join(', ')}` : ''}
                </Text>
                <Text style={[styles.completedMeta, Typography.caption]}>
                  Completed {comp.completedAt}
                </Text>
                {comp.earnings > 0 ? (
                  <Text style={styles.completedEarnings}>+₹{comp.earnings} earned</Text>
                ) : comp.paymentLabel ? (
                  <Text style={styles.completedEarnings}>{comp.paymentLabel}</Text>
                ) : null}
              </Card>
            ))}
          </View>
        ) : activeTab === 'assigned' && filteredAssignments.length > 0 ? (
          /* Assigned Kitchen Card(s) */
          <View style={{ gap: Spacing.md }}>
            {filteredAssignments.map((assignedItem) => {
              const itemOrders = assignedItem.orders || [];
              return (
                <View key={assignedItem.id}>
                  <Text style={styles.countExplainer}>
                    {itemOrders.length} assigned {itemOrders.length === 1 ? 'order' : 'orders'} · {assignedItem.assignmentNumber}
                  </Text>

                  <Card variant="highlighted" padding="lg" style={styles.assignmentCard}>
                    <View style={styles.cardHeaderRow}>
                      <Text style={styles.assignmentTag}>{assignedItem.assignmentNumber}</Text>
                      <Badge label="Assigned" variant="assigned" size="sm" />
                    </View>

                    <Text style={[styles.kitchenName, Typography.h2]}>
                      {assignedItem.kitchen.name}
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
                      accessibilityLabel={`Open location of ${assignedItem.kitchen.name} on map`}>
                      <Icon name="map-pin" size={14} color={Palette.primary} />
                      <Text style={styles.kitchenAddress}>
                        {assignedItem.kitchen.location}
                      </Text>
                      <Text style={styles.arrowIcon}>↗</Text>
                    </Pressable>

                    <View style={styles.assignmentDetailsBadgeRow}>
                      <Text style={styles.detailsBadge}>
                        {itemOrders.length} {itemOrders.length === 1 ? 'order' : 'orders'} · {itemOrders.length} {itemOrders.length === 1 ? 'stop' : 'stops'}
                      </Text>
                      {assignedItem.pickupDeadline ? (
                        <Text style={styles.detailsBadge}>Pickup by {assignedItem.pickupDeadline}</Text>
                      ) : null}
                    </View>

                    <View style={styles.divider} />

                    {/* Individual Orders Detail within this Assignment */}
                    <View style={styles.ordersListBlock}>
                      {itemOrders.map((ord) => {
                        const zone = getOrderZone(ord, assignedItem.kitchen);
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
                              <Badge label="Assigned" variant="assigned" size="sm" />
                            </View>

                            {zone?.label ? (
                              <View
                                style={[
                                  styles.orderZoneBadgeCompact,
                                  { borderColor: zone.outside ? Palette.redError : zoneColor(zone.zoneNumber) },
                                ]}>
                                <View style={[styles.zoneDot, { backgroundColor: zone.outside ? Palette.redError : zoneColor(zone.zoneNumber) }]} />
                                <Text style={styles.orderZoneBadgeTextCompact}>{zone.label}</Text>
                              </View>
                            ) : null}

                            <View style={styles.customerRow}>
                              <View style={styles.customerAvatar}>
                                <Text style={styles.customerAvatarText}>{ord.customer.initials}</Text>
                              </View>
                              <View style={styles.customerInfoCol}>
                                <Text style={[styles.customerName, Typography.bodyBold]}>
                                  {ord.customer.name}
                                </Text>
                                <Text style={styles.orderMetaText}>
                                  {ord.items.length} items · {ord.payment?.status || (ord.payment?.amount != null ? `₹${ord.payment.amount}` : '')}
                                </Text>
                              </View>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                    {filteredAssignments.length > 1 ? (
                      <Button
                        title={`Accept assignment · ${itemOrders.length} ${itemOrders.length === 1 ? 'order' : 'orders'}`}
                        onPress={() => handleAcceptAssignment(assignedItem.id)}
                        size="md"
                        fullWidth
                        style={{ marginTop: Spacing.md }}
                      />
                    ) : null}
                  </Card>
                </View>
              );
            })}
          </View>
        ) : (activeTab === 'accepted' || activeTab === 'ongoing') && filteredAssignments.length > 0 ? (
          <View style={styles.completedSection}>
            {filteredAssignments.map((item) => {
              const orderCount = item.orders?.length || 0;
              const isAccepted = activeTab === 'accepted';
              return (
                <Card key={item.id} variant="highlighted" padding="lg" style={styles.assignmentCard}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.assignmentTag}>{item.assignmentNumber || item.assignmentCode || item.id}</Text>
                    <Badge
                      label={(s => s.charAt(0).toUpperCase() + s.slice(1))(String(item.status || activeTab).toLowerCase().replace(/_/g, ' '))}
                      variant={isAccepted ? 'accepted' : 'ongoing'}
                      size="sm"
                    />
                  </View>
                  <Text style={[styles.kitchenName, Typography.h2]}>{item.kitchen?.name || 'Macra Ameerpet'}</Text>
                  <Text style={styles.kitchenAddress}>{item.kitchen?.address || item.kitchen?.location || ''}</Text>
                  <View style={styles.assignmentDetailsBadgeRow}>
                    <Text style={styles.detailsBadge}>
                      {orderCount} {orderCount === 1 ? 'order' : 'orders'} · {(item.orders || []).map((o) => o.orderNumber).join(', ')}
                    </Text>
                  </View>
                  <View style={{ marginTop: 12 }}>
                    <Button
                      title={isAccepted ? 'Go to Kitchen Pickup' : 'Open Active Delivery'}
                      size="md"
                      fullWidth
                      onPress={() =>
                        router.push({
                          pathname: isAccepted ? '/kitchen-pickup' : '/tracking',
                          params: { assignmentId: item.id },
                        })
                      }
                    />
                  </View>
                </Card>
              );
            })}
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
    minHeight: 44,
    justifyContent: 'center',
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
    backgroundColor: Palette.white,
    marginBottom: 2,
  },
  zoneDot: { width: 8, height: 8, borderRadius: 4 },
  orderZoneBadgeTextCompact: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.ink,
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
