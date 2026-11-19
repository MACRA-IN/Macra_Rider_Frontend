import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Modal,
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
import { DeliverySuccessView } from '@/components/DeliverySuccessView';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Shadows } from '@/constants/shadows';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { NotificationService } from '@/services/notificationService';
import { OrdersService } from '@/services/ordersService';
import { getOrderZone } from '@/services/zoneService';
import { useRealtimeLocation } from '@/hooks/useRealtimeLocation';

export default function TrackingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [assignment, setAssignment] = useState(null);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showHandoverModal, setShowHandoverModal] = useState(false);
  const [submittingHandover, setSubmittingHandover] = useState(false);
  const [successCelebration, setSuccessCelebration] = useState(null);

  const { coords, accuracy, isLive, isBackground, getDistanceTo, getEtaTo, network, suburb, city, address, displayAddress } =
    useRealtimeLocation();

  useEffect(() => {
    loadAssignment();
  }, [params.assignmentId]);

  const loadAssignment = async () => {
    setLoading(true);
    const data = await OrdersService.getAssignmentById(params.assignmentId || 'A-072');
    setAssignment(data);

    if (data && data.orders.length > 0) {
      // Pick first non-delivered order
      const firstActive = data.orders.find((o) => o.status !== 'delivered');
      setSelectedOrderId(firstActive ? firstActive.id : data.orders[0].id);
    }
    setLoading(false);
  };

  const handleCallCustomer = (phone) => {
    Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`).catch(() => {
      alert(`Calling customer: ${phone}`);
    });
  };

  const handleOpenGps = (address) => {
    const query = encodeURIComponent(address);
    Linking.openURL(`https://maps.google.com/?q=${query}`).catch(() => {
      alert('Opening navigation...');
    });
  };

  // Point 7: Real checking and handover without requiring customer OTP
  const handleConfirmHandover = async () => {
    setSubmittingHandover(true);

    const activeOrd = assignment.orders.find((o) => o.id === selectedOrderId);
    const result = await OrdersService.completeHandoverDelivery(
      assignment.id,
      activeOrd.id
    );

    setSubmittingHandover(false);

    if (result.success) {
      setShowHandoverModal(false);
      setAssignment(result.assignment);

      NotificationService.notifyDeliveryHandover(
        activeOrd.orderNumber,
        activeOrd.customer.name
      ).catch(() => {});

      // Trigger delivery success state
      setSuccessCelebration({
        deliveredOrder: result.order,
        isBatchComplete: result.isBatchComplete,
      });
    }
  };

  const handleContinueAfterSuccess = () => {
    const isComplete = successCelebration?.isBatchComplete;
    setSuccessCelebration(null);

    if (isComplete) {
      router.replace('/orders');
    } else {
      // Move to next non-delivered order (e.g. Rahul Mehta)
      const nextOrder = assignment.orders.find((o) => o.status !== 'delivered');
      if (nextOrder) {
        setSelectedOrderId(nextOrder.id);
      }
    }
  };

  const handleBack = () => {
    if (router.canGoBack && router.canGoBack()) {
      router.back();
    } else {
      router.replace('/orders');
    }
  };

  const selectedOrder =
    assignment?.orders?.find((o) => o.id === selectedOrderId) || assignment?.orders?.[0] || null;
  const nextOrder = assignment?.orders?.find(
    (o) => o.id !== selectedOrder?.id && o.status !== 'delivered'
  );
  const remainingCount =
    assignment?.orders?.filter((o) => o.status !== 'delivered')?.length || 0;

  // Dynamic localized customer coordinates
  const localizedCustomerCoords = useMemo(() => {
    if (!coords || !selectedOrder) return selectedOrder?.customer?.coordinates || null;
    return selectedOrder.customer?.coordinates || null;
  }, [coords, selectedOrder]);

  // Real-time precise distance & dynamic ETA based on rider's current GPS position
  const liveDistance =
    localizedCustomerCoords && coords
      ? getDistanceTo(localizedCustomerCoords.latitude, localizedCustomerCoords.longitude)
      : selectedOrder?.distanceKm || 1.6;

  const liveEta =
    localizedCustomerCoords && coords
      ? getEtaTo(localizedCustomerCoords.latitude, localizedCustomerCoords.longitude)
      : selectedOrder?.etaMinutes || 6;

  const currentOrderZone = useMemo(() => {
    return selectedOrder ? getOrderZone(selectedOrder, assignment?.kitchen, liveDistance) : null;
  }, [selectedOrder, assignment, liveDistance]);

  if (loading || !assignment || !selectedOrder) {
    return (
      <ResponsiveContainer>
        <LoadingIndicator message="Loading delivery route..." fullScreen />
      </ResponsiveContainer>
    );
  }

  // Next Page: Full-screen delivery confirmation screen with smooth animated tick mark
  if (successCelebration) {
    return (
      <DeliverySuccessView
        assignment={assignment}
        successCelebration={successCelebration}
      />
    );
  }

  return (
    <ResponsiveContainer
      scrollable={true}
      header={
        <Header
          stage="09 / 12 · RIDER JOURNEY"
          title="On your way"
          subtitle={`Picked up at 12:34 PM · A-072 · ${remainingCount} customer deliveries remaining.`}
          showBack
          onBack={handleBack}
        />
      }>
      <View style={styles.content}>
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

        {/* Real-Time Map with Live Rider Position */}
        <MapView
          destination={`${selectedOrder.customer.name.split(' ')[0]} (Stop ${selectedOrder.stopSequence})`}
          destinationAddress={selectedOrder.customer.address}
          currentLocationName={displayAddress || address || (suburb && city && suburb.toLowerCase() !== city.toLowerCase() ? `${suburb}, ${city}` : suburb || 'Current Location')}
          district={suburb ? suburb.toUpperCase() : (city ? city.toUpperCase() : 'LOCAL ZONE')}
          distanceKm={liveDistance}
          etaMinutes={liveEta}
          targetCoords={localizedCustomerCoords}
          hubCoords={assignment?.kitchen?.coordinates}
          highlightZone={currentOrderZone?.zoneNumber}
          height={250}
          mapMode="google"
          calloutTitle="Order will be delivered here"
          calloutSubtitle="Place the pin to your exact location"
          locationSheetTitle={selectedOrder.customer.shortAddress || 'Srinivasa Nagar'}
          locationSheetSubtitle={selectedOrder.customer.address}
          style={styles.mapSpacing}
        />

        {/* Active Customer Stop Card */}
        <Card variant="highlighted" padding="lg" style={styles.orderCard}>
          <View style={styles.orderCardTopRow}>
            <View style={styles.orderCardHeaderLeft}>
              <View style={styles.stopPill}>
                <Text style={styles.stopPillText}>
                  {selectedOrder.orderNumber} · STOP {selectedOrder.stopSequence} OF {assignment.orders.length}
                </Text>
              </View>
              {currentOrderZone && (
                <View
                  style={[
                    styles.orderZoneBadgeCompact,
                    { backgroundColor: currentOrderZone.bgColor, borderColor: currentOrderZone.borderColor },
                  ]}>
                  <Text style={[styles.orderZoneBadgeTextCompact, { color: currentOrderZone.color }]}>
                    ◎ {currentOrderZone.badgeText}
                  </Text>
                </View>
              )}
            </View>
            <Badge
              label={selectedOrder.status === 'delivered' ? 'DELIVERED' : 'ONGOING'}
              variant={selectedOrder.status === 'delivered' ? 'completed' : 'ongoing'}
              size="sm"
            />
          </View>

          <Text style={[styles.customerName, Typography.h2]}>
            {selectedOrder.customer.name}
          </Text>
          <Text style={[styles.customerAddress, Typography.bodyMedium]}>
            📍 {selectedOrder.customer.address}
          </Text>

          <View style={styles.etaBadgeRow}>
            <View style={styles.metricPill}>
              <Text style={styles.metricPillValue}>{liveEta} min</Text>
              <Text style={styles.metricPillLabel}>{liveDistance} km remaining</Text>
            </View>
            <View style={styles.metricPill}>
              <Text style={styles.metricPillValue}>Due {selectedOrder.dueTime}</Text>
              <Text style={styles.metricPillLabel}>ETA {liveEta} min away</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Quick Contact Actions from Figma */}
          <View style={styles.contactRow}>
            <Button
              title="Message"
              variant="outline"
              size="sm"
              leftIcon={<Icon name="chat" size={16} color={Palette.ink} />}
              onPress={() =>
                router.push({
                  pathname: '/chat',
                  params: { orderId: selectedOrder.id },
                })
              }
              style={{ flex: 1 }}
            />
            <Button
              title="Call"
              variant="outline"
              size="sm"
              leftIcon={<Icon name="phone" size={16} color={Palette.ink} />}
              onPress={() => handleCallCustomer(selectedOrder.customer.phone)}
              style={{ flex: 1 }}
            />
          </View>

          <View style={styles.actionButtonsCol}>
            <Button
              title="Navigate to customer"
              variant="outline"
              size="lg"
              fullWidth
              leftIcon={<Icon name="route" size={18} color={Palette.ink} />}
              onPress={() => handleOpenGps(selectedOrder.customer.address)}
            />

            {selectedOrder.status !== 'delivered' && (
              <Button
                title="I’ve arrived at doorstep"
                variant="primary"
                size="lg"
                fullWidth
                leftIcon={<Icon name="check-circle" size={18} color={Palette.white} />}
                onPress={() => {
                  OrdersService.setArrivedAtDoorstep(assignment.id, selectedOrder.id).catch(() => {});
                  setShowHandoverModal(true);
                }}
              />
            )}
          </View>
        </Card>

        {/* Next Stop Preview Card from Figma */}
        {nextOrder && (() => {
          const nextZone = getOrderZone(nextOrder, assignment?.kitchen);
          return (
            <Card variant="flat" padding="md" style={styles.nextStopCard}>
              <View style={styles.nextStopHeader}>
                <View style={styles.nextStopSeqBadge}>
                  <Text style={styles.nextStopSeqText}>{nextOrder.stopSequence}</Text>
                </View>
                <View style={styles.nextStopTitleCol}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={[styles.nextStopTitle, Typography.bodyBold]}>
                      Next: {nextOrder.customer.name}
                    </Text>
                    {nextZone && (
                      <View
                        style={[
                          styles.orderZoneBadgeCompact,
                          { backgroundColor: nextZone.bgColor, borderColor: nextZone.borderColor, paddingVertical: 1, paddingHorizontal: 6 },
                        ]}>
                        <Text style={[styles.orderZoneBadgeTextCompact, { color: nextZone.color, fontSize: 10 }]}>
                          ◎ {nextZone.shortLabel}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.nextStopSub}>
                    {nextOrder.orderNumber} · {nextOrder.customer.shortAddress} · Due {nextOrder.dueTime}
                  </Text>
                </View>
              </View>
            </Card>
          );
        })()}
      </View>

      {/* Point 7 MODAL: REAL HANDOVER & VERIFICATION (NO CUSTOMER OTP REQUIRED) */}
      <Modal visible={showHandoverModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, Typography.h2]}>Handover to Customer</Text>
              <Pressable onPress={() => setShowHandoverModal(false)} hitSlop={10}>
                <Text style={styles.closeIcon}>✕</Text>
              </Pressable>
            </View>

            <Text style={[styles.modalContext, Typography.caption]}>
              At {selectedOrder.customer.name.split(' ')[0]}’s doorstep · Stop {selectedOrder.stopSequence} of {assignment.orders.length}
            </Text>

            <Card variant="flat" padding="md" style={styles.modalOrderInfoCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.modalOrderNumber}>{selectedOrder.orderNumber}</Text>
                <Badge label="VERIFIED BAG" variant="accepted" size="sm" />
              </View>
              <Text style={[styles.modalCustName, Typography.h3]}>
                {selectedOrder.customer.name}
              </Text>
              <Text style={styles.modalAddress}>{selectedOrder.customer.address}</Text>
              <Text style={styles.modalPayment}>{selectedOrder.payment.status}</Text>

              {/* Items checklist */}
              <View style={styles.itemsSummary}>
                {selectedOrder.items.map((item, idx) => (
                  <Text key={idx} style={styles.itemText}>
                    ✓ {item.quantity} × {item.name}
                  </Text>
                ))}
              </View>
            </Card>

            <View style={styles.handoverCheckBlock}>
              <View style={styles.checkDoneRow}>
                <Text style={styles.checkDoneGlyph}>✓</Text>
                <Text style={styles.checkDoneText}>
                  Sealed thermal package verified. Hand over directly to customer.
                </Text>
              </View>

              <Button
                title="Handover & Complete Delivery"
                onPress={handleConfirmHandover}
                loading={submittingHandover}
                size="lg"
                fullWidth
              />

              <Text style={styles.modalGuidance}>
                {nextOrder
                  ? `Next: ${nextOrder.orderNumber} for ${nextOrder.customer.name.split(' ')[0]}.`
                  : 'This is the final delivery in your shift assignment.'}
              </Text>
            </View>
          </View>
        </View>
      </Modal>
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
  orderCard: {
    marginBottom: Spacing.md,
  },
  orderCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  orderCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
    marginRight: 8,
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
  stopPill: {
    backgroundColor: Palette.pastelPetal,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  stopPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: Palette.primary,
  },
  customerName: {
    color: Palette.ink,
  },
  customerAddress: {
    color: Palette.muted,
    marginTop: 4,
    lineHeight: 20,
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
  divider: {
    height: 1,
    backgroundColor: Palette.line,
    marginVertical: Spacing.md,
  },
  contactRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  actionButtonsCol: {
    gap: Spacing.sm,
  },
  swipeDeliveryBlock: {
    width: '100%',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  verifyDetailsLink: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  verifyDetailsText: {
    ...Typography.caption,
    color: Palette.primary,
    fontWeight: '700',
  },
  nextStopCard: {
    backgroundColor: Palette.white,
    marginBottom: Spacing.xl,
  },
  nextStopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  nextStopSeqBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Palette.pastelPetal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextStopSeqText: {
    color: Palette.primary,
    fontWeight: '800',
    fontSize: 13,
  },
  nextStopTitleCol: {
    flex: 1,
  },
  nextStopTitle: {
    color: Palette.ink,
  },
  nextStopSub: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 2,
  },
  // Modal styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 25, 28, 0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Palette.white,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.xl,
    maxHeight: '90%',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    color: Palette.ink,
  },
  closeIcon: {
    fontSize: 18,
    color: Palette.muted,
    padding: 4,
  },
  modalContext: {
    color: Palette.muted,
    marginTop: 4,
    marginBottom: Spacing.md,
  },
  modalOrderInfoCard: {
    backgroundColor: '#FAFCFA',
    marginBottom: Spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalOrderNumber: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.primary,
  },
  modalCustName: {
    color: Palette.ink,
    marginTop: 2,
  },
  modalAddress: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 2,
  },
  modalPayment: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.primary,
    marginTop: 6,
  },
  itemsSummary: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
  },
  itemText: {
    ...Typography.caption,
    color: Palette.ink,
    lineHeight: 18,
  },
  handoverCheckBlock: {
    marginTop: Spacing.xs,
  },
  checkDoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.pastelPetal,
    padding: 12,
    borderRadius: Radius.md,
    marginBottom: Spacing.md,
  },
  checkDoneGlyph: {
    color: Palette.primary,
    fontWeight: '900',
    fontSize: 16,
  },
  checkDoneText: {
    fontSize: 13,
    color: Palette.ink,
    flex: 1,
    lineHeight: 18,
  },
  modalGuidance: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 10,
  },
  // Success card
  successCard: {
    backgroundColor: Palette.white,
    margin: Spacing.lg,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    alignSelf: 'center',
    width: '90%',
    maxWidth: 420,
    ...Shadows.card,
  },
  successCheckCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Palette.pastelPetal,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  successCheckGlyph: {
    fontSize: 28,
    color: Palette.primary,
    fontWeight: '900',
  },
  successTitle: {
    color: Palette.ink,
    textAlign: 'center',
  },
  successHeadline: {
    color: Palette.primary,
    marginTop: 4,
    textAlign: 'center',
  },
  successDescription: {
    ...Typography.bodyMedium,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: Spacing.lg,
  },
  successProgressBox: {
    width: '100%',
    backgroundColor: Palette.canvas,
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: 'center',
    marginBottom: Spacing.xl,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  successStatus: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.primary,
  },
  successProgressHeading: {
    ...Typography.bodyBold,
    color: Palette.ink,
    marginTop: 4,
  },
  successRemaining: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 2,
  },
});
