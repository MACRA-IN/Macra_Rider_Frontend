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
  MapView,
  ResponsiveContainer,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { OrdersService } from '@/services/ordersService';

export default function KitchenPickupScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [assignment, setAssignment] = useState(null);
  const [hasArrived, setHasArrived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    loadAssignment();
  }, [params.assignmentId]);

  const loadAssignment = async () => {
    setLoading(true);
    const data = await OrdersService.getAssignmentById(params.assignmentId || 'A-072');
    setAssignment(data);
    setLoading(false);
  };

  const handleToggleCheck = async (orderId) => {
    setErrorMessage('');
    const updated = await OrdersService.toggleOrderBagCheck(assignment.id, orderId);
    setAssignment(updated);
  };

  const handleOpenGps = () => {
    const query = encodeURIComponent('Green Table Kitchen, 12th Main Road, Indiranagar, Bengaluru');
    Linking.openURL(`https://maps.google.com/?q=${query}`).catch(() => {
      alert('Opening navigation to Green Table Kitchen...');
    });
  };

  const handleConfirmPickup = async () => {
    setSubmitting(true);
    setErrorMessage('');
    const result = await OrdersService.confirmKitchenPickup(assignment.id);
    setSubmitting(false);

    if (result.success) {
      const firstPicked = result.assignment.orders.find((o) => o.bagChecked);
      router.replace({
        pathname: '/tracking',
        params: {
          assignmentId: assignment.id,
          orderId: firstPicked ? firstPicked.id : assignment.orders[0].id,
        },
      });
    } else {
      setErrorMessage(result.error);
    }
  };

  if (loading || !assignment) {
    return (
      <ResponsiveContainer>
        <LoadingIndicator message="Loading kitchen route..." fullScreen />
      </ResponsiveContainer>
    );
  }

  const checkedOrders = assignment.orders.filter((o) => o.bagChecked);
  const checkedCount = checkedOrders.length;
  const canConfirm = checkedCount > 0;

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          title={hasArrived ? 'Confirm pickup' : 'To kitchen'}
          subtitle={
            hasArrived
              ? `At ${assignment.kitchen.name} · Select orders ready to collect`
              : `En route to ${assignment.kitchen.name} · ${assignment.orders.length} orders ready`
          }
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
        {!hasArrived ? (
          /* KITCHEN NAVIGATION */
          <View>
            <MapView
              destination={assignment.kitchen.name}
              district="INDIRANAGAR"
              distanceKm={1.8}
              etaMinutes={6}
              height={220}
              style={styles.mapSpacing}
            />

            <Card variant="flat" padding="lg" style={styles.infoCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.stageTag}>A-072 · Pickup</Text>
                <Badge label="Accepted" variant="accepted" size="sm" />
              </View>

              <Text style={[styles.kitchenName, Typography.h2]}>
                {assignment.kitchen.name}
              </Text>
              <Text style={[styles.kitchenAddress, Typography.bodyMedium]}>
                {assignment.kitchen.address}
              </Text>

              <View style={styles.etaBadgeRow}>
                <View style={styles.metricPill}>
                  <Text style={styles.metricPillValue}>1.8 km</Text>
                  <Text style={styles.metricPillLabel}>via 12th Main</Text>
                </View>
                <View style={styles.metricPill}>
                  <Text style={styles.metricPillValue}>6 min</Text>
                  <Text style={styles.metricPillLabel}>Arrive 12:32 PM</Text>
                </View>
              </View>
            </Card>

            <View style={styles.buttonStack}>
              <Button
                title="Open in Maps"
                variant="outline"
                size="lg"
                onPress={handleOpenGps}
                fullWidth
                leftIcon={<Icon name="route" size={18} color={Palette.ink} />}
              />
              <Button
                title="I’ve arrived at kitchen"
                variant="primary"
                size="lg"
                onPress={() => setHasArrived(true)}
                fullWidth
                leftIcon={<Icon name="check-circle" size={18} color={Palette.white} />}
              />
            </View>

            <Text style={styles.guidanceText}>
              Use the courier entrance at the side counter.
            </Text>
          </View>
        ) : (
          /* PICKUP CONFIRMATION */
          <View>
            <Card variant="flat" padding="md" style={styles.arrivalBanner}>
              <Text style={[styles.arrivalKitchen, Typography.bodyBold]}>
                {assignment.kitchen.name}
              </Text>
              <Text style={[styles.arrivalTime, Typography.caption]}>
                Arrived 12:32 PM · Orders ready at pickup counter
              </Text>
            </Card>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Checklist of Orders */}
            <View style={styles.checklistSection}>
              <Text style={styles.choiceHeading}>Select orders to collect</Text>

              {assignment.orders.map((ord) => (
                <Card
                  key={ord.id}
                  variant="flat"
                  padding="md"
                  style={[styles.orderCheckCard, ord.bagChecked && styles.orderCheckCardSelected]}>
                  <View style={styles.orderHeaderRow}>
                    <Text style={styles.orderIdText}>{ord.orderNumber}</Text>
                    <Badge label="Ready" variant="accepted" size="sm" />
                  </View>

                  <Text style={[styles.customerName, Typography.bodyBold]}>
                    {ord.customer.name}
                  </Text>
                  <Text style={styles.orderSummaryText}>
                    {ord.items.length} items · ₹{ord.payment.amount} · Online
                  </Text>

                  <View style={styles.itemsBox}>
                    {ord.items.map((item, idx) => (
                      <Text key={idx} style={styles.itemLine}>
                        • {item.quantity} × {item.name}
                      </Text>
                    ))}
                  </View>

                  <Pressable
                    onPress={() => handleToggleCheck(ord.id)}
                    style={[styles.checkboxRow, ord.bagChecked && styles.checkboxRowChecked]}>
                    <View
                      style={[
                        styles.checkboxSquare,
                        ord.bagChecked && styles.checkboxSquareChecked,
                      ]}>
                      {ord.bagChecked && <Icon name="check" size={14} color={Palette.white} />}
                    </View>
                    <Text style={[styles.checkboxLabel, ord.bagChecked && styles.checkboxLabelChecked]}>
                      {ord.bagChecked ? 'Selected for this trip' : 'Tap to select this order'}
                    </Text>
                  </Pressable>
                </Card>
              ))}
            </View>

            {/* Ready summary card */}
            <Card variant="flat" padding="md" style={styles.summaryCard}>
              <View style={styles.summaryTop}>
                <Text style={[styles.summaryTitle, Typography.bodyBold]}>Selected for dispatch</Text>
                <Badge
                  label={`${checkedCount} of ${assignment.orders.length} orders`}
                  variant={checkedCount > 0 ? 'accepted' : 'assigned'}
                  size="sm"
                />
              </View>
              <Text style={styles.summarySub}>
                Confirm when ready to begin navigation to customer delivery stops.
              </Text>

              <View style={styles.ctaWrapper}>
                <Button
                  title={
                    checkedCount === 0
                      ? 'Select at least 1 order to proceed'
                      : `Confirm pickup · ${checkedCount} order${checkedCount > 1 ? 's' : ''}`
                  }
                  disabled={!canConfirm}
                  loading={submitting}
                  size="lg"
                  fullWidth
                  onPress={handleConfirmPickup}
                />
              </View>
            </Card>

            <Text style={styles.guidanceText}>
              Ensure package tamper seals are intact before leaving the hub.
            </Text>
          </View>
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
  mapSpacing: {
    marginBottom: Spacing.md,
  },
  infoCard: {
    marginBottom: Spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  stageTag: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.muted,
  },
  kitchenName: {
    color: Palette.ink,
    marginBottom: 4,
  },
  kitchenAddress: {
    color: Palette.muted,
    lineHeight: 20,
  },
  etaBadgeRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: Spacing.md,
  },
  metricPill: {
    backgroundColor: Palette.slate100,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  metricPillValue: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  metricPillLabel: {
    fontSize: 11,
    color: Palette.muted,
    marginTop: 1,
  },
  buttonStack: {
    gap: 10,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  guidanceText: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: 4,
  },
  arrivalBanner: {
    backgroundColor: Palette.slate50,
    marginBottom: Spacing.md,
  },
  arrivalKitchen: {
    color: Palette.ink,
  },
  arrivalTime: {
    color: Palette.muted,
    marginTop: 2,
  },
  errorBox: {
    backgroundColor: Palette.redSoft,
    borderColor: Palette.redError,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  errorText: {
    color: Palette.redError,
    fontSize: 13,
  },
  checklistSection: {
    marginBottom: Spacing.md,
  },
  choiceHeading: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.muted,
    marginBottom: Spacing.sm,
  },
  orderCheckCard: {
    marginBottom: Spacing.sm,
  },
  orderCheckCardSelected: {
    borderColor: Palette.slate900,
  },
  orderHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  orderIdText: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  customerName: {
    color: Palette.ink,
  },
  orderSummaryText: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 2,
  },
  itemsBox: {
    backgroundColor: Palette.slate50,
    borderRadius: Radius.xs,
    padding: 8,
    marginVertical: 10,
    gap: 2,
  },
  itemLine: {
    fontSize: 12,
    color: Palette.slate700,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Palette.line,
    backgroundColor: Palette.white,
    marginTop: 4,
    minHeight: 44,
  },
  checkboxRowChecked: {
    backgroundColor: Palette.slate50,
    borderColor: Palette.slate900,
  },
  checkboxSquare: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Palette.slate400,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.white,
  },
  checkboxSquareChecked: {
    backgroundColor: Palette.slate900,
    borderColor: Palette.slate900,
  },
  checkboxLabel: {
    fontSize: 13,
    color: Palette.muted,
    fontWeight: '500',
  },
  checkboxLabelChecked: {
    color: Palette.ink,
    fontWeight: '600',
  },
  summaryCard: {
    marginBottom: Spacing.md,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  summaryTitle: {
    color: Palette.ink,
  },
  summarySub: {
    ...Typography.caption,
    color: Palette.muted,
  },
  ctaWrapper: {
    marginTop: Spacing.md,
  },
});
