import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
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
  MapView,
  ResponsiveContainer,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { NotificationService } from '@/services/notificationService';
import { OrdersService } from '@/services/ordersService';
import { getOrderZone } from '@/services/zoneService';
import { useRealtimeLocation } from '@/hooks/useRealtimeLocation';

export default function KitchenPickupScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const targetId = params.assignmentId;
  const [assignment, setAssignment] = useState(() => OrdersService.getCachedAssignmentById(targetId));
  const [hasArrived, setHasArrived] = useState(() => {
    const cached = OrdersService.getCachedAssignmentById(targetId);
    return cached?.status === 'arrived_at_kitchen' || cached?.status === 'ongoing';
  });
  const [loading, setLoading] = useState(() => !OrdersService.getCachedAssignmentById(targetId));
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const { coords, accuracy, isLive, isBackground, getDistanceTo, getEtaTo, network, suburb, city, address, displayAddress } =
    useRealtimeLocation();

  useEffect(() => {
    loadAssignment();
  }, [params.assignmentId]);

  const loadAssignment = async () => {
    if (!assignment) {
      setLoading(true);
    }
    try {
      const data = await OrdersService.getAssignmentById(targetId);
      if (data) {
        setAssignment(data);
        if (data.status === 'arrived_at_kitchen' || data.status === 'ongoing') {
          setHasArrived(true);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const kitchenToUse = useMemo(() => {
    return (
      assignment?.kitchen || {
        id: 'k-green-table',
        name: 'Macra DarkStore Kitchen',
        location: suburb ? `${suburb} Hub` : 'Delivery Hub',
        address: address || `${suburb || 'Local Zone'}, ${city || 'India'}`,
        phone: '040 4123 8920',
        coordinates: coords
          ? { latitude: coords.latitude + 0.005, longitude: coords.longitude + 0.005 }
          : { latitude: 17.4378, longitude: 78.4586 },
      }
    );
  }, [assignment, coords, suburb, city, address]);

  const handleToggleCheck = (orderId) => {
    if (!assignment) return;
    setErrorMessage('');
    // 1. Optimistic UI update: instantly update state in memory for 0ms visual delay
    setAssignment((prev) => {
      if (!prev || !prev.orders) return prev;
      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, bagChecked: !o.bagChecked } : o
        ),
      };
    });

    // 2. Sync with background service without blocking UI
    OrdersService.toggleOrderBagCheck(assignment.id, orderId).catch((err) => {
      console.warn('Failed to sync bag check in background:', err);
    });
  };

  const handleSelectAll = () => {
    if (!assignment || !assignment.orders) return;
    const shouldSelectAll = assignment.orders.some((o) => !o.bagChecked);
    setErrorMessage('');
    setAssignment((prev) => {
      if (!prev || !prev.orders) return prev;
      return {
        ...prev,
        orders: prev.orders.map((o) => ({ ...o, bagChecked: shouldSelectAll })),
      };
    });
    assignment.orders.forEach((o) => {
      if (o.bagChecked !== shouldSelectAll) {
        OrdersService.toggleOrderBagCheck(assignment.id, o.id).catch(() => {});
      }
    });
  };

  const handleOpenGps = () => {
    const query = encodeURIComponent(`${kitchenToUse?.name || 'Macra kitchen'}, ${kitchenToUse?.address || kitchenToUse?.location}`);
    Linking.openURL(`https://maps.google.com/?q=${query}`).catch(() => {
      alert(`Opening navigation to ${kitchenToUse?.name}...`);
    });
  };

  const handleConfirmPickup = async () => {
    setSubmitting(true);
    setErrorMessage('');
    const result = await OrdersService.confirmKitchenPickup(
      assignment.id,
      (assignment.orders || []).filter((o) => o.bagChecked).map((o) => o.id)
    );
    setSubmitting(false);

    if (result.success) {
      // Find the first picked order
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

  // Point 6: Rider's choice to pick 1 or 2 orders
  const checkedOrders = assignment.orders.filter((o) => o.bagChecked);
  const checkedCount = checkedOrders.length;
  const canConfirm = checkedCount > 0;

  const liveDistance = kitchenToUse?.coordinates && coords
    ? getDistanceTo(kitchenToUse.coordinates.latitude, kitchenToUse.coordinates.longitude)
    : 1.4;
  const liveEta = kitchenToUse?.coordinates && coords
    ? getEtaTo(kitchenToUse.coordinates.latitude, kitchenToUse.coordinates.longitude)
    : 5;

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          stage={
            hasArrived
              ? '08 / 12 · RIDER JOURNEY'
              : '07 / 12 · RIDER JOURNEY'
          }
          title={hasArrived ? 'Confirm pickup' : 'To the kitchen'}
          subtitle={
            hasArrived
              ? `At ${assignment.kitchen.name} · Select orders you wish to collect.`
              : `${assignment.assignmentNumber || assignment.id} · En route to ${assignment.kitchen.name} · ${assignment.orders.length} orders ready.`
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
          /* SCREEN 07: KITCHEN NAVIGATION */
          <View>
            {/* Real-time Telemetry Bar */}
            <View style={styles.telemetryBar}>
              <View style={styles.telemetryItem}>
                <View style={[styles.telemetryDot, isBackground && styles.telemetryDotBg]} />
                <Text style={styles.telemetryText}>
                  {coords
                    ? `GPS Live: ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)} (±${accuracy || 5}m)`
                    : 'GPS: Acquiring satellite lock...'}
                </Text>
              </View>
              <View style={styles.telemetryDivider} />
              <View style={styles.telemetryItem}>
                <Text style={styles.telemetryText}>
                  {network?.details || 'Online'}
                </Text>
              </View>
            </View>

            <MapView
              destination={kitchenToUse?.name || assignment.kitchen.name}
              destinationAddress={kitchenToUse?.address || kitchenToUse?.location}
              currentLocationName={displayAddress || address || (suburb && city && suburb.toLowerCase() !== city.toLowerCase() ? `${suburb}, ${city}` : suburb || 'Current Location')}
              district={kitchenToUse?.location?.split(',')?.[0]?.trim()?.toUpperCase() || 'ZONE'}
              distanceKm={liveDistance}
              etaMinutes={liveEta}
              targetCoords={kitchenToUse?.coordinates}
              highlightZone={assignment?.orders?.[0] ? getOrderZone(assignment.orders[0], kitchenToUse).zoneNumber : null}
              height={230}
              mapMode="google"
              style={styles.mapSpacing}
            />

            <Card variant="highlighted" padding="lg" style={styles.infoCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.stageTag}>{assignment.assignmentNumber || assignment.id} · PICKUP</Text>
                <Badge label="ACCEPTED" variant="accepted" size="sm" />
              </View>

              <Text style={[styles.kitchenName, Typography.h2]}>
                {kitchenToUse?.name || assignment.kitchen.name}
              </Text>
              <Text style={[styles.kitchenAddress, Typography.bodyMedium]}>
                {kitchenToUse?.address || assignment.kitchen.address}
              </Text>

              <View style={styles.etaBadgeRow}>
                <View style={styles.metricPill}>
                  <Text style={styles.metricPillValue}>{liveDistance} km</Text>
                  <Text style={styles.metricPillLabel}>via 12th Main</Text>
                </View>
                <View style={styles.metricPill}>
                  <Text style={styles.metricPillValue}>{liveEta} min</Text>
                  <Text style={styles.metricPillLabel}>ETA {liveEta} min away</Text>
                </View>
              </View>
            </Card>

            <View style={styles.buttonStack}>
              <Button
                title="Navigate to kitchen"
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
                onPress={async () => {
                  try {
                    await OrdersService.markArrivedAtKitchen(assignment.id);
                    setHasArrived(true);
                  } catch (e) {
                    setErrorMessage(e?.message || 'Could not update your arrival. Check your connection and try again.');
                  }
                }}
                fullWidth
                leftIcon={<Icon name="check-circle" size={18} color={Palette.white} />}
              />
            </View>

            <Text style={styles.guidanceText}>
              Use the side entrance. Collect ready orders before leaving.
            </Text>
          </View>
        ) : (
          /* SCREEN 08: PICKUP CONFIRMATION (Rider's Choice of 1 or 2 orders) */
          <View>
            <Card variant="flat" padding="md" style={styles.arrivalBanner}>
              <Text style={[styles.arrivalKitchen, Typography.bodyBold]}>
                {assignment.kitchen.name}
              </Text>
              <Text style={[styles.arrivalTime, Typography.caption]}>
                Arrived 12:32 PM · Orders ready for pickup
              </Text>
            </Card>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            {/* Checklist of Orders - Rider can pick 1 or 2 */}
            <View style={styles.checklistSection}>
              <View style={styles.checklistTitleRow}>
                <Text style={styles.choiceHeading}>
                  SELECT ORDERS TO COLLECT:
                </Text>
                <Pressable
                  onPress={handleSelectAll}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.selectAllBtn,
                    pressed && { opacity: 0.7 },
                  ]}>
                  <Text style={styles.selectAllText}>
                    {checkedCount === assignment.orders.length ? 'Deselect all' : 'Select both bags ✓'}
                  </Text>
                </Pressable>
              </View>

              {assignment.orders.map((ord) => {
                const ordZone = getOrderZone(ord, kitchenToUse);
                return (
                  <Card
                    key={ord.id}
                    variant={ord.bagChecked ? 'highlighted' : 'flat'}
                    padding="md"
                    style={styles.orderCheckCard}>
                    <View style={styles.orderHeaderRow}>
                      <View style={styles.orderHeaderLeft}>
                        <Text style={styles.orderIdText}>{ord.orderNumber}</Text>
                        {ordZone && (
                          <View
                            style={[
                              styles.orderZoneBadgeCompact,
                              { backgroundColor: ordZone.bgColor, borderColor: ordZone.borderColor },
                            ]}>
                            <Text style={[styles.orderZoneBadgeTextCompact, { color: ordZone.color }]}>
                              ◎ {ordZone.badgeText}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Badge label="READY" variant="accepted" size="sm" />
                    </View>

                    <Text style={[styles.customerName, Typography.bodyBold]}>
                      {ord.customer.name}
                    </Text>
                    <Text style={styles.orderSummaryText}>
                      {ord.items.length} items · ₹{ord.payment.amount} · Paid online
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
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={({ pressed }) => [
                        styles.checkboxRow,
                        ord.bagChecked && styles.checkboxRowChecked,
                        pressed && { opacity: 0.7 },
                      ]}>
                      <View
                        style={[
                          styles.checkboxSquare,
                          ord.bagChecked && styles.checkboxSquareChecked,
                        ]}>
                        {ord.bagChecked && <Text style={styles.checkmarkIcon}>✓</Text>}
                      </View>
                      <Text style={styles.checkboxLabel}>
                        {ord.bagChecked ? 'Selected for pickup' : 'Tap to select this order'}
                      </Text>
                    </Pressable>
                  </Card>
                );
              })}
            </View>

            {/* Ready summary card */}
            <Card variant="flat" padding="md" style={styles.summaryCard}>
              <View style={styles.summaryTop}>
                <Text style={[styles.summaryTitle, Typography.bodyBold]}>Ready to head out?</Text>
                <Badge
                  label={`${checkedCount} of ${assignment.orders.length} selected`}
                  variant={checkedCount > 0 ? 'accepted' : 'assigned'}
                  size="sm"
                />
              </View>
              <Text style={styles.summarySub}>
                You can pick 1 or 2 orders based on your preference and bag space.
              </Text>

              <View style={styles.ctaWrapper}>
                <Button
                  title={
                    checkedCount === 0
                      ? 'Select at least 1 order to pick up'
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
              Collect selected sealed bags and secure them in your thermal carrier.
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
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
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
  telemetryDotBg: {
    backgroundColor: '#3B82F6',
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
    marginBottom: 6,
  },
  stageTag: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.primary,
    letterSpacing: 0.6,
  },
  kitchenName: {
    color: Palette.ink,
  },
  kitchenAddress: {
    color: Palette.muted,
    marginTop: 4,
  },
  etaBadgeRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: Spacing.md,
  },
  metricPill: {
    backgroundColor: '#F3F6F4',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  metricPillValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  metricPillLabel: {
    fontSize: 11,
    color: Palette.muted,
  },
  buttonStack: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  guidanceText: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: 4,
  },
  arrivalBanner: {
    backgroundColor: Palette.pastelPetal,
    borderColor: '#FFB8DC',
    marginBottom: Spacing.md,
  },
  arrivalKitchen: {
    color: Palette.primary,
  },
  arrivalTime: {
    color: Palette.ink,
    marginTop: 2,
  },
  errorBox: {
    backgroundColor: Palette.redBg,
    padding: 10,
    borderRadius: Radius.sm,
    marginBottom: Spacing.md,
  },
  errorText: {
    ...Typography.caption,
    color: Palette.redError,
    fontWeight: '700',
  },
  checklistSection: {
    gap: Spacing.md,
    marginBottom: Spacing.md,
  },
  checklistTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  choiceHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.muted,
    letterSpacing: 0.8,
  },
  selectAllBtn: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: Radius.xs,
    backgroundColor: Palette.pastelPetal,
    borderWidth: 1,
    borderColor: '#FFB8DC',
    cursor: 'pointer',
  },
  selectAllText: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.primary,
  },
  orderCheckCard: {
    backgroundColor: Palette.white,
  },
  orderHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  orderHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
    marginRight: 6,
  },
  orderZoneBadgeCompact: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.xs,
    borderWidth: 1,
  },
  orderZoneBadgeTextCompact: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  orderIdText: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.primary,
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
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
  },
  itemLine: {
    ...Typography.caption,
    color: Palette.ink,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    backgroundColor: '#FAFCFA',
    borderWidth: 1.5,
    borderColor: Palette.line,
    cursor: 'pointer',
    userSelect: 'none',
  },
  checkboxRowChecked: {
    backgroundColor: Palette.pastelPetal,
    borderColor: '#FFB8DC',
  },
  checkboxSquare: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Palette.muted,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.white,
  },
  checkboxSquareChecked: {
    borderColor: Palette.primary,
    backgroundColor: Palette.primary,
  },
  checkmarkIcon: {
    color: Palette.white,
    fontSize: 13,
    fontWeight: '900',
  },
  checkboxLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  summaryCard: {
    marginBottom: Spacing.md,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryTitle: {
    color: Palette.ink,
  },
  summarySub: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 4,
  },
  ctaWrapper: {
    marginTop: Spacing.md,
  },
});
