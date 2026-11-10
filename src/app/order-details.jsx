import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Linking,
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
          title={assignment.assignmentNumber}
          subtitle="Accepted · 1 kitchen pickup, 2 customer deliveries"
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
        <Card variant="flat" padding="lg" style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.badgeLabel}>Pickup location</Text>
            <Badge label="Accepted" variant="accepted" size="sm" />
          </View>

          <Text style={[styles.kitchenTitle, Typography.h2]}>
            {assignment.kitchen.name}
          </Text>
          <View style={styles.locationRow}>
            <Icon name="map-pin" size={15} color={Palette.muted} />
            <Text style={[styles.kitchenAddress, Typography.bodyMedium]}>
              {assignment.kitchen.address}
            </Text>
          </View>

          <View style={styles.kitchenMetaRow}>
            <Pressable onPress={handleCallKitchen} style={styles.phoneActionRow}>
              <Icon name="phone" size={14} color={Palette.accent} />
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
            <Text style={styles.instructionHeading}>Pickup instructions</Text>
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
                  <Text style={styles.stopSeqText}>Stop {ord.stopSequence}</Text>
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
                  <View style={styles.customerAddressRow}>
                    <Icon name="map-pin" size={13} color={Palette.muted} />
                    <Text style={styles.customerAddress} numberOfLines={2}>
                      {ord.customer.address}
                    </Text>
                  </View>
                  <Text style={styles.customerOrderMeta}>
                    {ord.items.length} items · ₹{ord.payment.amount} · Online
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
            Next step: collect ready packages at Green Table Kitchen.
          </Text>
        </View>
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
    fontSize: 12,
    fontWeight: '600',
    color: Palette.muted,
  },
  kitchenTitle: {
    color: Palette.ink,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  kitchenAddress: {
    color: Palette.muted,
    lineHeight: 20,
    flex: 1,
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
    fontWeight: '500',
    color: Palette.accent,
  },
  badgeTimeRow: {
    marginTop: 10,
  },
  timeBadge: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.slate700,
    backgroundColor: Palette.slate100,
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
    backgroundColor: Palette.slate50,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: Palette.slate900,
  },
  instructionHeading: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.inkSecondary,
    marginBottom: 4,
  },
  instructionText: {
    ...Typography.caption,
    color: Palette.ink,
    lineHeight: 18,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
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
    gap: 12,
    marginBottom: Spacing.xl,
  },
  stopCard: {
    marginBottom: Spacing.xs,
  },
  stopTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  stopSeqPill: {
    backgroundColor: Palette.slate100,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.xs,
  },
  stopSeqText: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.slate700,
  },
  orderIdTag: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  dueTimeTag: {
    fontSize: 11,
    color: Palette.muted,
    marginLeft: 'auto',
    fontVariant: ['tabular-nums'],
  },
  customerDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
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
  customerTextCol: {
    marginLeft: 10,
    flex: 1,
  },
  customerName: {
    color: Palette.ink,
  },
  customerAddressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  customerAddress: {
    ...Typography.caption,
    color: Palette.muted,
    flex: 1,
  },
  customerOrderMeta: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 4,
  },
  itemsBlock: {
    backgroundColor: Palette.slate50,
    borderRadius: Radius.xs,
    padding: 8,
    marginTop: 10,
    gap: 2,
  },
  itemText: {
    fontSize: 12,
    color: Palette.slate700,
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
