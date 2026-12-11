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
import { OrdersService } from '@/services/ordersService';
import { getOrderZone } from '@/services/zoneService';

export default function OrderDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const targetId = params.assignmentId;
  const [assignment, setAssignment] = useState(() => OrdersService.getCachedAssignmentById(targetId));
  const [loading, setLoading] = useState(() => !OrdersService.getCachedAssignmentById(targetId));
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    loadAssignment();
  }, [params.assignmentId]);

  const loadAssignment = async () => {
    if (!assignment) {
      setLoading(true);
    }
    try {
      const data = await OrdersService.getAssignmentById(targetId);
      if (data) setAssignment(data);
    } finally {
      setLoading(false);
    }
  };

  const handleCallKitchen = () => {
    const phone = assignment?.kitchen?.phone;
    if (!phone) {
      alert('The kitchen phone number is not available. Contact rider support.');
      return;
    }
    Linking.openURL(`tel:${String(phone).replace(/\s+/g, '')}`).catch(() => {
      alert(`Calling ${assignment.kitchen.name}: ${phone}`);
    });
  };

  const kitchenMapUrl = assignment?.kitchen?.coordinates
    ? `https://www.google.com/maps/search/?api=1&query=${assignment.kitchen.coordinates.latitude},${assignment.kitchen.coordinates.longitude}`
    : assignment?.kitchen
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${assignment.kitchen.name}, ${assignment.kitchen.address || assignment.kitchen.location || ''}`)}`
      : '#';

  const handleOpenKitchenLocation = () => {
    if (!assignment?.kitchen) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(kitchenMapUrl, '_blank');
    } else {
      Linking.openURL(kitchenMapUrl).catch(() => {
        alert(`Opening navigation to ${assignment.kitchen.name}: ${assignment.kitchen.address || assignment.kitchen.location}`);
      });
    }
  };

  if (loading) {
    return (
      <ResponsiveContainer>
        <LoadingIndicator message="Loading assignment details..." fullScreen />
      </ResponsiveContainer>
    );
  }

  if (!assignment) {
    return (
      <ResponsiveContainer
        scrollable={true}
        header={
          <Header
            stage="06 / 12 · RIDER JOURNEY"
            title="Order Details"
            showBack
            onBack={() => router.replace('/orders')}
          />
        }>
        <EmptyState
          icon="📋"
          title="Assignment unavailable"
          description="No active assignment details were found."
          actionTitle="View Orders"
          onAction={() => router.replace('/orders')}
        />
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          stage="06 / 12 · RIDER JOURNEY"
          title={assignment.assignmentNumber || assignment.id}
          subtitle={assignment.kitchen?.name || 'Kitchen pickup details'}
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
        {/* Kitchen Pickup Card */}
        <Card variant="highlighted" padding="lg" style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.badgeLabel}>
              {assignment.assignmentNumber || assignment.id} · {(assignment.orders || []).length} ORDERS
            </Text>
            <Badge label={assignment.status.toUpperCase()} variant="accepted" size="sm" />
          </View>

          <Text style={[styles.kitchenTitle, Typography.h2]}>
            {assignment.kitchen.name}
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
            accessibilityLabel={`Open location of ${assignment.kitchen.name} on map`}>
            <Icon name="map-pin" size={14} color={Palette.primary} />
            <Text style={styles.kitchenAddress}>
              {assignment.kitchen.location || assignment.kitchen.address}
            </Text>
            <Text style={styles.arrowIcon}>↗</Text>
          </Pressable>

          <View style={styles.kitchenMetaRow}>
            <Pressable onPress={handleCallKitchen} style={styles.phoneActionRow}>
              <Icon name="phone" size={14} color={Palette.primary} />
              <Text style={styles.phoneText}>
                {assignment.kitchen.phone} · Lead: {assignment.kitchen.leadName}
              </Text>
            </Pressable>
          </View>

          <View style={styles.badgeTimeRow}>
            <Text style={styles.timeBadge}>
              Pickup by {assignment.pickupDeadline}
              {assignment.etaMinutes ? ` (${assignment.etaMinutes} min)` : ''}
            </Text>
            <View style={styles.kitchenRadarPill}>
              <Text style={styles.kitchenRadarText}>◎ 1KM · 2KM · 3KM RADAR</Text>
            </View>
          </View>

        </Card>

        {/* Customer Delivery Stops Section */}
        <View style={styles.sectionHeadingRow}>
          <Text style={[styles.sectionHeading, Typography.h3]}>
            Customer delivery stops ({assignment.orders?.length || 0})
          </Text>
          <Text style={styles.sequenceNote}>Sequential route</Text>
        </View>

        <View style={styles.stopsList}>
          {assignment.orders.map((ord) => {
            const zone = getOrderZone(ord, assignment.kitchen);
            return (
              <Card key={ord.id} variant="flat" padding="md" style={styles.stopCard}>
                <View style={styles.stopTopRow}>
                  <View style={styles.stopSeqPill}>
                    <Text style={styles.stopSeqText}>STOP {ord.stopSequence}</Text>
                  </View>
                  <Text style={styles.orderIdTag}>{ord.orderNumber}</Text>

                  {/* Prominent Zone Number Badge */}
                  <View
                    style={[
                      styles.orderZoneBadge,
                      { backgroundColor: zone.bgColor, borderColor: zone.borderColor },
                    ]}>
                    <Text style={[styles.orderZoneBadgeText, { color: zone.color }]}>
                      ◎ {zone.shortLabel}
                    </Text>
                  </View>

                  <Text style={styles.dueTimeTag}>Due {ord.dueTime}</Text>
                </View>

                {/* Zone Radius Banner */}
                <View
                  style={[
                    styles.zoneRadiusBanner,
                    { backgroundColor: zone.bgColor, borderColor: zone.lightBorder },
                  ]}>
                  <Icon name="map-pin" size={13} color={zone.color} />
                  <Text style={[styles.zoneRadiusText, { color: zone.color }]}>
                    {zone.badgeText} ({zone.calculatedDistanceKm} km from kitchen)
                  </Text>
                </View>

                <View style={styles.customerDetailRow}>
                  <View style={styles.customerAvatar}>
                    <Text style={styles.customerAvatarText}>{ord.customer.initials}</Text>
                  </View>
                  <View style={styles.customerTextCol}>
                    <Text style={[styles.customerName, Typography.bodyBold]}>
                      {ord.customer.name}
                    </Text>
                    <Text style={styles.customerAddress} numberOfLines={2}>
                      📍 {ord.customer.address}
                    </Text>
                    <Text style={styles.customerOrderMeta}>
                      {ord.items.length} items · {ord.payment?.status || (ord.payment?.amount != null ? `₹${ord.payment.amount}` : '')}
                    </Text>
                  </View>
                </View>

                {/* Items List */}
                <View style={styles.itemsBlock}>
                  {ord.items.map((item, idx) => (
                    <Text key={idx} style={styles.itemText}>
                      • {item.quantity} × {item.name}
                    </Text>
                  ))}
                </View>
              </Card>
            );
          })}
        </View>

        {/* CTA Button to Kitchen Navigation */}
        <View style={styles.ctaWrapper}>
          {(() => {
            const st = String(assignment?.status || '').toLowerCase();
            const isAssigned = st === 'assigned';
            const isOngoing = ['picked_up', 'out_for_delivery', 'ongoing'].includes(st);
            return (
              <Button
                title={
                  isOngoing
                    ? 'Continue to delivery'
                    : isAssigned
                      ? 'Accept & Navigate to kitchen'
                      : 'Navigate to kitchen'
                }
                loading={accepting}
                disabled={accepting}
                onPress={async () => {
                  if (isOngoing) {
                    router.push({
                      pathname: '/tracking',
                      params: { assignmentId: assignment.id },
                    });
                    return;
                  }
                  if (isAssigned) {
                    setAccepting(true);
                    try {
                      const updated = await OrdersService.acceptAssignment(assignment.id);
                      if (updated) setAssignment(updated);
                    } catch (err) {
                      alert(err?.message || 'Could not accept this assignment. Please refresh.');
                      setAccepting(false);
                      loadAssignment();
                      return;
                    }
                    setAccepting(false);
                  }
                  router.push({
                    pathname: '/kitchen-pickup',
                    params: { assignmentId: assignment.id },
                  });
                }}
                size="lg"
                fullWidth
                leftIcon={<Icon name="route" size={18} color="#FFFFFF" />}
              />
            );
          })()}
          <Text style={styles.ctaGuidance}>
            Next step: reach {assignment?.kitchen?.name || 'the kitchen'} to collect{' '}
            {assignment?.orders?.length === 1 ? 'the order' : `all ${assignment?.orders?.length || 0} orders`}.
          </Text>
        </View>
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
  sectionCard: {
    marginBottom: Spacing.xl,
    overflow: 'hidden',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    flexWrap: 'wrap',
    gap: 8,
  },
  badgeLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.primary,
    letterSpacing: 0.6,
  },
  kitchenTitle: {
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
  kitchenMetaRow: {
    marginTop: 8,
  },
  phoneActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  phoneText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.primary,
  },
  badgeTimeRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  kitchenRadarPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kitchenRadarText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.3,
  },
  timeBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.ink,
    backgroundColor: '#F3F6F4',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    alignSelf: 'flex-start',
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  sectionHeading: {
    color: Palette.ink,
  },
  sequenceNote: {
    ...Typography.caption,
    color: Palette.muted,
  },
  stopsList: {
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  stopCard: {
    backgroundColor: Palette.white,
    overflow: 'hidden',
  },
  stopTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    flexWrap: 'wrap',
    gap: 6,
  },
  stopSeqPill: {
    backgroundColor: Palette.pastelPetal,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  stopSeqText: {
    fontSize: 10,
    fontWeight: '800',
    color: Palette.primary,
  },
  orderIdTag: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.ink,
  },
  orderZoneBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  orderZoneBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  zoneRadiusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    borderWidth: 1,
    marginBottom: 8,
  },
  zoneRadiusText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  dueTimeTag: {
    fontSize: 11,
    color: Palette.muted,
    fontWeight: '600',
  },
  customerDetailRow: {
    flexDirection: 'row',
    gap: 10,
  },
  customerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerAvatarText: {
    color: Palette.white,
    fontWeight: '700',
    fontSize: 13,
  },
  customerTextCol: {
    flex: 1,
  },
  customerName: {
    color: Palette.ink,
  },
  customerAddress: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 2,
  },
  customerOrderMeta: {
    fontSize: 12,
    color: Palette.primary,
    fontWeight: '700',
    marginTop: 2,
  },
  itemsBlock: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
  },
  itemText: {
    ...Typography.caption,
    color: Palette.ink,
  },
  ctaWrapper: {
    marginTop: Spacing.sm,
  },
  ctaGuidance: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: 8,
  },
});
