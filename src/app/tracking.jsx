import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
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
import { useRoadRoute } from '@/services/routeService';
import { useRealtimeLocation } from '@/hooks/useRealtimeLocation';

export default function TrackingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const targetAssignmentId = params.assignmentId;
  const [assignment, setAssignment] = useState(() => OrdersService.getCachedAssignmentById(targetAssignmentId));
  const [selectedOrderId, setSelectedOrderId] = useState(() => {
    const cached = OrdersService.getCachedAssignmentById(targetAssignmentId);
    if (cached?.orders?.length > 0) {
      if (params.orderId) {
        const found = cached.orders.find((o) => o.id === params.orderId || o.orderNumber === params.orderId);
        if (found) return found.id;
      }
      const firstActive = cached.orders.find((o) => o.status !== 'delivered');
      return firstActive ? firstActive.id : cached.orders[0].id;
    }
    return null;
  });
  const [loading, setLoading] = useState(() => !OrdersService.getCachedAssignmentById(targetAssignmentId));
  const [showHandoverModal, setShowHandoverModal] = useState(false);
  const [submittingHandover, setSubmittingHandover] = useState(false);
  const [deliveryCode, setDeliveryCode] = useState('');
  const [cashConfirmed, setCashConfirmed] = useState(false);
  const [handoverError, setHandoverError] = useState('');
  const [successCelebration, setSuccessCelebration] = useState(null);

  const { coords, accuracy, isLive, isBackground, getDistanceTo, getEtaTo, network, suburb, city, address, displayAddress } =
    useRealtimeLocation();

  useEffect(() => {
    loadAssignment();
  }, [params.assignmentId, params.orderId]);

  const loadAssignment = async () => {
    if (!assignment) {
      setLoading(true);
    }
    try {
      const data = await OrdersService.getAssignmentById(targetAssignmentId);
      if (data) {
        setAssignment(data);
        if (data.orders && data.orders.length > 0 && !selectedOrderId) {
          if (params.orderId) {
            const found = data.orders.find((o) => o.id === params.orderId || o.orderNumber === params.orderId);
            if (found) {
              setSelectedOrderId(found.id);
              return;
            }
          }
          const firstActive = data.orders.find((o) => o.status !== 'delivered');
          setSelectedOrderId(firstActive ? firstActive.id : data.orders[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCallCustomer = (phone) => {
    if (!phone) return;
    Linking.openURL(`tel:${String(phone).replace(/\s+/g, '')}`).catch(() => {
      alert(`Calling customer: ${phone}`);
    });
  };

  const handleOpenGps = (address) => {
    const query = encodeURIComponent(address);
    Linking.openURL(`https://maps.google.com/?q=${query}`).catch(() => {
      alert('Opening navigation...');
    });
  };

  // Handover: the customer reads out the 4-digit delivery code from their order tracking.
  const handleConfirmHandover = async () => {
    setSubmittingHandover(true);
    setHandoverError('');

    const activeOrd = assignment.orders.find((o) => o.id === selectedOrderId);
    const isCod = activeOrd?.payment?.method === 'cod';
    if (isCod && !cashConfirmed) {
      setSubmittingHandover(false);
      setHandoverError(`Collect ₹${activeOrd.payment.amountToCollect} in cash and tick the confirmation first.`);
      return;
    }
    const result = await OrdersService.completeHandoverDelivery(
      assignment.id,
      activeOrd.id,
      deliveryCode,
      isCod ? { cashCollectedAmount: activeOrd.payment.amountToCollect } : {}
    );

    setSubmittingHandover(false);

    if (!result.success) {
      setHandoverError(result.error || 'Could not complete the delivery.');
      return;
    }

    if (result.success) {
      setShowHandoverModal(false);
      setDeliveryCode('');
      setCashConfirmed(false);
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

  // Customer coordinates for active stop (safe when selectedOrder is null)
  const localizedCustomerCoords = selectedOrder?.customer?.coordinates || null;

  // Real-time road-based distance & traffic-aware ETA via backend Google Routes API
  const roadRoute = useRoadRoute(coords, localizedCustomerCoords);
  const liveDistance = roadRoute.distanceKm;
  const liveEta = roadRoute.etaMinutes ?? selectedOrder?.etaMinutes ?? null;

  const currentOrderZone = useMemo(() => {
    if (!selectedOrder) return null;
    return getOrderZone(selectedOrder, assignment?.kitchen, liveDistance);
  }, [selectedOrder, assignment, liveDistance]);

  if (loading) {
    return (
      <ResponsiveContainer>
        <LoadingIndicator variant="map" fullScreen />
      </ResponsiveContainer>
    );
  }

  if (!assignment || !selectedOrder) {
    return (
      <ResponsiveContainer
        scrollable={true}
        header={
          <Header
            stage="09 / 12 · RIDER JOURNEY"
            title="Live Route"
            subtitle="Active delivery route"
            showBack
            onRefresh={loadAssignment}
            onBack={() => router.replace('/orders')}
          />
        }>
        <EmptyState
          icon="🧭"
          title="No active delivery right now"
          description="Accept an order assignment and confirm kitchen pickup to view the live customer delivery route."
          actionTitle="View Orders"
          onAction={() => router.replace('/orders')}
        />
      </ResponsiveContainer>
    );
  }

  // Next Page: Full-screen delivery confirmation screen with smooth animated tick mark
  if (successCelebration) {
    return (
      <DeliverySuccessView
        assignment={assignment}
        successCelebration={successCelebration}
        onContinue={handleContinueAfterSuccess}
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
          subtitle={`${assignment?.assignmentNumber || assignment?.id || 'Batch'} · ${remainingCount} customer deliveries remaining.`}
          showBack
          onRefresh={loadAssignment}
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

        {/* Multi-Stop Interactive Order Switcher */}
        {assignment?.orders && assignment.orders.length > 1 && (
          <View style={styles.stopSwitcherCard}>
            <View style={styles.stopSwitcherHeader}>
              <Text style={styles.stopSwitcherLabel}>DELIVERY STOPS ({assignment.orders.length})</Text>
              <Text style={styles.stopSwitcherHint}>Tap any stop to view & deliver</Text>
            </View>
            <View style={styles.stopTabsRow}>
              {assignment.orders.map((ord) => {
                const isSelected = ord.id === selectedOrder?.id;
                const isDelivered = ord.status === 'delivered';
                const isAtDoorstep = ord.status === 'at_doorstep';
                return (
                  <Pressable
                    key={ord.id}
                    onPress={() => setSelectedOrderId(ord.id)}
                    hitSlop={6}
                    style={({ pressed }) => [
                      styles.stopTabButton,
                      isSelected && styles.stopTabButtonActive,
                      isDelivered && styles.stopTabButtonDelivered,
                      pressed && { opacity: 0.8 },
                    ]}>
                    <View style={styles.stopTabHeaderRow}>
                      <View
                        style={[
                          styles.stopSeqPillSmall,
                          isSelected && styles.stopSeqPillSmallActive,
                          isDelivered && styles.stopSeqPillSmallDelivered,
                        ]}>
                        <Text
                          style={[
                            styles.stopSeqPillTextSmall,
                            isSelected && styles.stopSeqPillTextSmallActive,
                            isDelivered && styles.stopSeqPillTextSmallDelivered,
                          ]}>
                          Stop {ord.stopSequence}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.stopStatusBadgeSmall,
                          isDelivered
                            ? styles.stopStatusBadgeDelivered
                            : isAtDoorstep
                            ? styles.stopStatusBadgeAtDoor
                            : isSelected
                            ? styles.stopStatusBadgeActive
                            : styles.stopStatusBadgeNext,
                        ]}>
                        <Text
                          style={[
                            styles.stopStatusBadgeTextSmall,
                            isDelivered
                              ? styles.stopStatusBadgeTextDelivered
                              : isAtDoorstep
                              ? styles.stopStatusBadgeTextAtDoor
                              : isSelected
                              ? styles.stopStatusBadgeTextActive
                              : styles.stopStatusBadgeTextNext,
                          ]}>
                          {isDelivered ? '✓ DELIVERED' : (isAtDoorstep ? 'AT DOOR' : (isSelected ? 'ACTIVE' : 'NEXT'))}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.stopTabCustomerName, isSelected && styles.stopTabCustomerNameActive]} numberOfLines={1}>
                      {ord.customer.name}
                    </Text>
                    <Text style={styles.stopTabMeta} numberOfLines={1}>
                      {ord.orderNumber} · {ord.dueTime}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {/* Real-Time Map with Live Rider Position */}
        <MapView
          destination={`${selectedOrder.customer.name.split(' ')[0]} (Stop ${selectedOrder.stopSequence})`}
          destinationAddress={selectedOrder.customer.address}
          currentLocationName={displayAddress || address || (suburb && city && suburb.toLowerCase() !== city.toLowerCase() ? `${suburb}, ${city}` : suburb || 'Current Location')}
          district={suburb ? suburb.toUpperCase() : (city ? city.toUpperCase() : 'LOCAL ZONE')}
          distanceKm={liveDistance}
          etaMinutes={liveEta}
          targetCoords={localizedCustomerCoords}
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
              <Text style={styles.metricPillValue}>
                {liveEta != null ? `${liveEta} min` : 'Updating...'}
              </Text>
              <Text style={styles.metricPillLabel}>
                {liveDistance != null ? `${liveDistance} km road remaining` : 'Road distance updating'}
              </Text>
            </View>
            <View style={styles.metricPill}>
              <Text style={styles.metricPillValue}>Due {selectedOrder.dueTime}</Text>
              <Text style={styles.metricPillLabel}>
                {liveEta != null ? `ETA ${liveEta} min to customer` : 'Route ETA updating'}
              </Text>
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

        {/* Next Stop Interactive Preview Card */}
        {nextOrder && (() => {
          const nextZone = getOrderZone(nextOrder, assignment?.kitchen);
          return (
            <Pressable
              onPress={() => setSelectedOrderId(nextOrder.id)}
              hitSlop={8}
              style={({ pressed }) => [
                styles.nextStopPressable,
                pressed && { opacity: 0.8, transform: [{ scale: 0.99 }] },
              ]}>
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
                  <View style={styles.nextStopSwitchActionPill}>
                    <Text style={styles.nextStopSwitchActionText}>Deliver Stop {nextOrder.stopSequence} →</Text>
                  </View>
                </View>
              </Card>
            </Pressable>
          );
        })()}
      </View>

      {/* HANDOVER MODAL: delivery code verification */}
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

              <Text style={styles.codeLabel}>Customer delivery code</Text>
              <TextInput
                value={deliveryCode}
                onChangeText={(value) => {
                  setDeliveryCode(value.replace(/\D/g, '').slice(0, 8));
                  setHandoverError('');
                }}
                placeholder="4-digit code"
                keyboardType="number-pad"
                maxLength={8}
                style={styles.codeInput}
                accessibilityLabel="Customer delivery code"
              />
              <Text style={styles.codeHint}>Ask the customer for the code shown in their order tracking.</Text>
              {selectedOrder.payment?.method === 'cod' ? (
                <Pressable
                  onPress={() => {
                    setCashConfirmed((v) => !v);
                    setHandoverError('');
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: cashConfirmed }}
                  style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 10 }}
                >
                  <Text style={{ fontSize: 18, marginRight: 8 }}>{cashConfirmed ? '☑' : '☐'}</Text>
                  <Text style={{ flex: 1, fontWeight: '600' }}>
                    I have collected ₹{selectedOrder.payment.amountToCollect} in cash from the customer
                  </Text>
                </Pressable>
              ) : null}
              {handoverError ? <Text style={styles.codeError}>{handoverError}</Text> : null}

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
    paddingBottom: 150, // Adequate clearance for bottom tabs navigation bar
  },
  stopSwitcherCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: Spacing.md,
    marginBottom: Spacing.md,
    ...Shadows.card,
  },
  stopSwitcherHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  stopSwitcherLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.muted,
    letterSpacing: 0.5,
  },
  stopSwitcherHint: {
    fontSize: 11,
    color: Palette.primary,
    fontWeight: '700',
  },
  stopTabsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  stopTabButton: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: Radius.sm,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 10,
    cursor: 'pointer',
  },
  stopTabButtonActive: {
    backgroundColor: Palette.pastelPetal,
    borderColor: Palette.primary,
  },
  stopTabButtonDelivered: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  stopTabHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  stopSeqPillSmall: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: Radius.xs,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopSeqPillSmallActive: {
    backgroundColor: Palette.primary,
  },
  stopSeqPillSmallDelivered: {
    backgroundColor: '#BBF7D0',
  },
  stopSeqPillTextSmall: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
  },
  stopSeqPillTextSmallActive: {
    color: Palette.white,
  },
  stopSeqPillTextSmallDelivered: {
    color: '#15803D',
  },
  stopStatusBadgeSmall: {
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: Radius.xs,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stopStatusBadgeActive: {
    backgroundColor: '#FFE4F2',
    borderColor: '#FBCFE8',
  },
  stopStatusBadgeDelivered: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  stopStatusBadgeAtDoor: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  stopStatusBadgeNext: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
  },
  stopStatusBadgeTextSmall: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  stopStatusBadgeTextActive: {
    color: Palette.primary,
  },
  stopStatusBadgeTextDelivered: {
    color: '#15803D',
  },
  stopStatusBadgeTextAtDoor: {
    color: '#B45309',
  },
  stopStatusBadgeTextNext: {
    color: '#64748B',
  },
  stopTabCustomerName: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
    marginTop: 2,
  },
  stopTabCustomerNameActive: {
    color: Palette.primary,
    fontWeight: '800',
  },
  stopTabMeta: {
    fontSize: 11,
    color: Palette.muted,
    marginTop: 2,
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
  nextStopPressable: {
    marginBottom: Spacing.xl,
    cursor: 'pointer',
  },
  nextStopCard: {
    backgroundColor: Palette.white,
    borderColor: '#FFCAE4',
    borderWidth: 1.5,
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
  nextStopSwitchActionPill: {
    backgroundColor: Palette.pastelPetal,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: '#FFB8DC',
  },
  nextStopSwitchActionText: {
    fontSize: 11,
    fontWeight: '800',
    color: Palette.primary,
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
  codeLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.ink,
    marginTop: 12,
    marginBottom: 6,
  },
  codeInput: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: Radius.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 22,
    letterSpacing: 8,
    textAlign: 'center',
    color: Palette.ink,
    backgroundColor: Palette.white,
  },
  codeHint: {
    fontSize: 12,
    color: Palette.muted,
    marginTop: 6,
    marginBottom: 10,
  },
  codeError: {
    fontSize: 13,
    color: '#DC2626',
    marginBottom: 10,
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
