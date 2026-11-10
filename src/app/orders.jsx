import { useLocalSearchParams, useRouter } from 'expo-router';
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
import { mockCompletedAssignments } from '@/services/mockData';
import { OrdersService } from '@/services/ordersService';

const TABS = [
  { id: 'assigned', label: 'Assigned', count: '2' },
  { id: 'accepted', label: 'Accepted', count: '0' },
  { id: 'ongoing', label: 'Ongoing', count: '0' },
  { id: 'completed', label: 'Completed', count: '6' },
];

export default function OrdersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [activeTab, setActiveTab] = useState(params.tab || 'assigned');
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (params.tab) {
      setActiveTab(params.tab);
    }
  }, [params.tab]);

  const loadData = async () => {
    setLoading(true);
    const data = await OrdersService.getAssignments();
    setAssignments(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAcceptAssignment = async (assignmentId) => {
    await OrdersService.acceptAssignment(assignmentId);
    router.push({
      pathname: '/order-details',
      params: { assignmentId },
    });
  };

  const activeAssignment = assignments[0];

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          title="Orders"
          subtitle="Assignments for your current shift"
        />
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
                <View style={[styles.tabCountPill, isSelected && styles.tabCountPillActive]}>
                  <Text style={[styles.tabCount, isSelected && styles.tabCountActive]}>
                    {tab.count}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {loading ? (
          <LoadingIndicator message="Loading orders..." />
        ) : activeTab === 'completed' ? (
          /* Completed Orders List */
          <View style={styles.completedSection}>
            <Text style={styles.countExplainer}>6 delivered orders · 3 assignments completed</Text>
            {mockCompletedAssignments.map((comp) => (
              <Card key={comp.id} variant="flat" padding="md" style={styles.completedCard}>
                <View style={styles.completedTopRow}>
                  <Text style={styles.completedId}>{comp.id}</Text>
                  <Badge label="Delivered" variant="completed" size="sm" />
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
            <Text style={styles.countExplainer}>2 orders · 1 kitchen pickup</Text>

            <Card variant="flat" padding="lg" style={styles.assignmentCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.assignmentTag}>{activeAssignment.assignmentNumber}</Text>
                <Badge label="Assigned" variant="assigned" size="sm" />
              </View>

              <Text style={[styles.kitchenName, Typography.h2]}>
                {activeAssignment.kitchen.name}
              </Text>
              <View style={styles.locationRow}>
                <Icon name="map-pin" size={15} color={Palette.muted} />
                <Text style={[styles.kitchenAddress, Typography.caption]}>
                  {activeAssignment.kitchen.location}
                </Text>
              </View>

              <View style={styles.assignmentDetailsBadgeRow}>
                <Text style={styles.detailsBadge}>2 orders · 2 customer stops</Text>
                <Text style={styles.detailsBadge}>Pickup by {activeAssignment.pickupDeadline}</Text>
              </View>

              <View style={styles.divider} />

              {/* Individual Orders Detail within this Assignment */}
              <View style={styles.ordersListBlock}>
                {activeAssignment.orders.map((ord) => (
                  <View key={ord.id} style={styles.orderCardItem}>
                    <View style={styles.orderTopRow}>
                      <Text style={styles.orderIdText}>{ord.orderNumber}</Text>
                      <Badge label="Assigned" variant="assigned" size="sm" />
                    </View>

                    <View style={styles.customerRow}>
                      <View style={styles.customerAvatar}>
                        <Text style={styles.customerAvatarText}>{ord.customer.initials}</Text>
                      </View>
                      <View style={styles.customerInfoCol}>
                        <Text style={[styles.customerName, Typography.bodyBold]}>
                          {ord.customer.name}
                        </Text>
                        <Text style={styles.orderMetaText}>
                          {ord.items.length} items · ₹{ord.payment.amount} · Online
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>

              <Button
                title="Accept assignment · 2 orders"
                onPress={() => handleAcceptAssignment(activeAssignment.id)}
                size="lg"
                fullWidth
              />

              <Text style={styles.groupGuidance}>Accept once to route both pickups together.</Text>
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
    paddingTop: Spacing.md,
    paddingBottom: Spacing.massive,
  },
  tabsContainer: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: Spacing.md,
    backgroundColor: Palette.slate100,
    padding: 3,
    borderRadius: Radius.md,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    borderRadius: Radius.sm,
  },
  tabButtonActive: {
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.muted,
  },
  tabLabelActive: {
    color: Palette.ink,
    fontWeight: '600',
  },
  tabCountPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 8,
    backgroundColor: Palette.slate200,
  },
  tabCountPillActive: {
    backgroundColor: Palette.slate100,
  },
  tabCount: {
    fontSize: 10,
    fontWeight: '600',
    color: Palette.slate600,
    fontVariant: ['tabular-nums'],
  },
  tabCountActive: {
    color: Palette.ink,
  },
  countExplainer: {
    ...Typography.caption,
    color: Palette.muted,
    marginBottom: Spacing.sm,
  },
  assignmentCard: {
    marginBottom: Spacing.xl,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  assignmentTag: {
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
    marginBottom: 8,
  },
  kitchenAddress: {
    color: Palette.muted,
  },
  assignmentDetailsBadgeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  detailsBadge: {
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
  ordersListBlock: {
    gap: 10,
    marginBottom: Spacing.lg,
  },
  orderCardItem: {
    backgroundColor: Palette.slate50,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  orderTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  orderIdText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  customerAvatar: {
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Palette.slate900,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerAvatarText: {
    color: Palette.white,
    fontSize: 12,
    fontWeight: '600',
  },
  customerInfoCol: {
    marginLeft: 10,
    flex: 1,
  },
  customerName: {
    color: Palette.ink,
  },
  orderMetaText: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 1,
  },
  groupGuidance: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: 8,
  },
  completedSection: {
    gap: 10,
  },
  completedCard: {
    marginBottom: Spacing.xs,
  },
  completedTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  completedId: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.muted,
    fontVariant: ['tabular-nums'],
  },
  completedKitchen: {
    color: Palette.ink,
    marginBottom: 2,
  },
  completedMeta: {
    color: Palette.muted,
    marginBottom: 4,
  },
  completedEarnings: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.emerald700,
    fontVariant: ['tabular-nums'],
  },
});
