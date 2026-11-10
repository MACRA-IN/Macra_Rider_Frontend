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

export default function OrderDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [assignment, setAssignment] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAssignment();
  }, [params.assignmentId]);

  const loadAssignment = async () => {
    setLoading(true);
    const data = await OrdersService.getAssignmentById(params.assignmentId || 'A-072');
    setAssignment(data);
    setLoading(false);
  };

  const handleCallKitchen = () => {
    Linking.openURL('tel:08041238920').catch(() => {
      alert('Calling Green Table Kitchen: 080 4123 8920');
    });
  };

  const kitchenMapUrl = assignment?.kitchen
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${assignment.kitchen.name}, ${assignment.kitchen.address || assignment.kitchen.location || '12th Main Road, Indiranagar, Bengaluru'}`)}`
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

  if (loading || !assignment) {
    return (
      <ResponsiveContainer>
        <LoadingIndicator message="Loading assignment details..." fullScreen />
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          stage="06 / 12 · RIDER JOURNEY"
          title={assignment.assignmentNumber}
          subtitle="Accepted at 12:26 PM · One kitchen pickup, two customer deliveries."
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
            <Text style={styles.badgeLabel}>A-072 · 2 ORDERS</Text>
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
            <Icon name="map-pin" size={15} color={Palette.primary} />
            <Text style={[styles.kitchenAddress, Typography.bodyMedium]}>
              {assignment.kitchen.address}
            </Text>
            <View style={styles.arrowButton}>
              <Text style={styles.arrowIcon}>↗</Text>
            </View>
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
            <Text style={styles.timeBadge}>Pickup by {assignment.pickupDeadline} (9 min)</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.instructionsBox}>
            <Text style={styles.instructionHeading}>KITCHEN PICKUP INSTRUCTIONS:</Text>
            <Text style={styles.instructionText}>{assignment.kitchen.instructions}</Text>
          </View>
        </Card>

        {/* Customer Delivery Stops Section */}
        <View style={styles.sectionHeadingRow}>
          <Text style={[styles.sectionHeading, Typography.h3]}>Customer delivery stops (2)</Text>
          <Text style={styles.sequenceNote}>Sequential route</Text>
        </View>

        <View style={styles.stopsList}>
          {assignment.orders.map((ord) => (
            <Card key={ord.id} variant="flat" padding="md" style={styles.stopCard}>
              <View style={styles.stopTopRow}>
                <View style={styles.stopSeqPill}>
                  <Text style={styles.stopSeqText}>STOP {ord.stopSequence}</Text>
                </View>
                <Text style={styles.orderIdTag}>{ord.orderNumber}</Text>
                <Text style={styles.dueTimeTag}>Due {ord.dueTime}</Text>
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
                    {ord.items.length} items · ₹{ord.payment.amount} · Paid online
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
          ))}
        </View>

        {/* CTA Button to Kitchen Navigation */}
        <View style={styles.ctaWrapper}>
          <Button
            title="Navigate to kitchen"
            onPress={() =>
              router.push({
                pathname: '/kitchen-pickup',
                params: { assignmentId: assignment.id },
              })
            }
            size="lg"
            fullWidth
            leftIcon={<Icon name="route" size={18} color="#FFFFFF" />}
          />
          <Text style={styles.ctaGuidance}>
            Next step: reach Green Table Kitchen to collect both orders.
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
    paddingBottom: Spacing.massive,
  },
  sectionCard: {
    marginBottom: Spacing.xl,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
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
  kitchenAddress: {
    color: Palette.ink,
    fontWeight: '500',
    textDecorationLine: 'underline',
    flex: 1,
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
  divider: {
    height: 1,
    backgroundColor: Palette.line,
    marginVertical: Spacing.md,
  },
  instructionsBox: {
    backgroundColor: '#FAFCFA',
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: Palette.primary,
  },
  instructionHeading: {
    fontSize: 10,
    fontWeight: '800',
    color: Palette.muted,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  instructionText: {
    ...Typography.caption,
    color: Palette.ink,
    lineHeight: 18,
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
  },
  stopTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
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
