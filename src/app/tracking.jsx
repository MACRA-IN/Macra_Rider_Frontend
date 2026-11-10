import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Linking,
  Modal,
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
import { DeliverySuccessView } from '@/components/DeliverySuccessView';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { OrdersService } from '@/services/ordersService';

export default function TrackingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();

  const [assignment, setAssignment] = useState(null);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showHandoverModal, setShowHandoverModal] = useState(false);
  const [submittingHandover, setSubmittingHandover] = useState(false);
  const [successCelebration, setSuccessCelebration] = useState(null);

  useEffect(() => {
    loadAssignment();
  }, [params.assignmentId]);

  const loadAssignment = async () => {
    setLoading(true);
    const data = await OrdersService.getAssignmentById(params.assignmentId || 'A-072');
    setAssignment(data);

    if (data && data.orders.length > 0) {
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

      setSuccessCelebration({
        deliveredOrder: result.order,
        isBatchComplete: result.isBatchComplete,
      });
    }
  };

  const handleBack = () => {
    if (router.canGoBack && router.canGoBack()) {
      router.back();
    } else {
      router.replace('/orders');
    }
  };

  if (loading || !assignment) {
    return (
      <ResponsiveContainer>
        <LoadingIndicator message="Loading delivery route..." fullScreen />
      </ResponsiveContainer>
    );
  }

  const selectedOrder =
    assignment.orders.find((o) => o.id === selectedOrderId) || assignment.orders[0];
  const nextOrder = assignment.orders.find(
    (o) => o.id !== selectedOrder.id && o.status !== 'delivered'
  );
  const remainingCount = assignment.orders.filter((o) => o.status !== 'delivered').length;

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
          title="Active route"
          subtitle={`Stop ${selectedOrder.stopSequence} of ${assignment.orders.length} · ${remainingCount} stop${remainingCount > 1 ? 's' : ''} remaining`}
          showBack
          onBack={handleBack}
        />
      }>
      <View style={styles.content}>
        {/* Route Map */}
        <MapView
          destination={`${selectedOrder.customer.name.split(' ')[0]} · Stop ${selectedOrder.stopSequence}`}
          district="INDIRANAGAR"
          distanceKm={selectedOrder.distanceKm}
          etaMinutes={selectedOrder.etaMinutes}
          height={220}
          style={styles.mapSpacing}
        />

        {/* Active Customer Stop Card */}
        <Card variant="flat" padding="lg" style={styles.orderCard}>
          <View style={styles.orderCardTopRow}>
            <View style={styles.stopPill}>
              <Text style={styles.stopPillText}>
                {selectedOrder.orderNumber} · Stop {selectedOrder.stopSequence} of {assignment.orders.length}
              </Text>
            </View>
            <Badge
              label={selectedOrder.status === 'delivered' ? 'Delivered' : 'En route'}
              variant={selectedOrder.status === 'delivered' ? 'completed' : 'ongoing'}
              size="sm"
            />
          </View>

          <Text style={[styles.customerName, Typography.h2]}>
            {selectedOrder.customer.name}
          </Text>
          <View style={styles.addressRow}>
            <Icon name="map-pin" size={15} color={Palette.muted} />
            <Text style={[styles.customerAddress, Typography.bodyMedium]}>
              {selectedOrder.customer.address}
            </Text>
          </View>

          <View style={styles.etaBadgeRow}>
            <View style={styles.metricPill}>
              <Text style={styles.metricPillValue}>{selectedOrder.etaMinutes} min</Text>
              <Text style={styles.metricPillLabel}>{selectedOrder.distanceKm} km away</Text>
            </View>
            <View style={styles.metricPill}>
              <Text style={styles.metricPillValue}>Due {selectedOrder.dueTime}</Text>
              <Text style={styles.metricPillLabel}>ETA 12:42 PM</Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Quick Contact Actions */}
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
              title="Call customer"
              variant="outline"
              size="sm"
              leftIcon={<Icon name="phone" size={16} color={Palette.ink} />}
              onPress={() => handleCallCustomer(selectedOrder.customer.phone)}
              style={{ flex: 1 }}
            />
          </View>

          <View style={styles.actionButtonsCol}>
            <Button
              title="Open turn-by-turn navigation"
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
                onPress={() => setShowHandoverModal(true)}
              />
            )}
          </View>
        </Card>

        {/* Next Stop Preview Card */}
        {nextOrder ? (
          <Card variant="flat" padding="md" style={styles.nextStopCard}>
            <View style={styles.nextStopHeader}>
              <View style={styles.nextStopSeqBadge}>
                <Text style={styles.nextStopSeqText}>{nextOrder.stopSequence}</Text>
              </View>
              <View style={styles.nextStopTitleCol}>
                <Text style={[styles.nextStopTitle, Typography.bodyBold]}>
                  Next: {nextOrder.customer.name}
                </Text>
                <Text style={styles.nextStopSub}>
                  {nextOrder.orderNumber} · {nextOrder.customer.shortAddress} · Due {nextOrder.dueTime}
                </Text>
              </View>
            </View>
          </Card>
        ) : null}
      </View>

      {/* MODAL: HANDOVER & VERIFICATION */}
      <Modal visible={showHandoverModal} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, Typography.h2]}>Handover verification</Text>
              <Pressable onPress={() => setShowHandoverModal(false)} hitSlop={10}>
                <Icon name="close" size={20} color={Palette.muted} />
              </Pressable>
            </View>

            <Text style={[styles.modalContext, Typography.caption]}>
              At doorstep · Stop {selectedOrder.stopSequence} of {assignment.orders.length}
            </Text>

            <Card variant="flat" padding="md" style={styles.modalOrderInfoCard}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.modalOrderNumber}>{selectedOrder.orderNumber}</Text>
                <Badge label="Sealed package" variant="accepted" size="sm" />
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
                    • {item.quantity} × {item.name}
                  </Text>
                ))}
              </View>
            </Card>

            <View style={styles.handoverCheckBlock}>
              <View style={styles.checkDoneRow}>
                <Icon name="check" size={16} color={Palette.emerald700} />
                <Text style={styles.checkDoneText}>
                  Thermal package verified. Hand over directly to recipient.
                </Text>
              </View>

              <Button
                title="Confirm handover & complete"
                onPress={handleConfirmHandover}
                loading={submittingHandover}
                size="lg"
                fullWidth
              />

              <Text style={styles.modalGuidance}>
                {nextOrder
                  ? `Next stop: ${nextOrder.orderNumber} for ${nextOrder.customer.name.split(' ')[0]}.`
                  : 'This completes all deliveries for this assignment.'}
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
    paddingTop: Spacing.md,
    paddingBottom: Spacing.massive,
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
  stopPill: {
    backgroundColor: Palette.slate100,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  stopPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.slate700,
  },
  customerName: {
    color: Palette.ink,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  customerAddress: {
    color: Palette.muted,
    lineHeight: 20,
    flex: 1,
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
  divider: {
    height: 1,
    backgroundColor: Palette.line,
    marginVertical: Spacing.md,
  },
  contactRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  actionButtonsCol: {
    gap: 10,
  },
  nextStopCard: {
    marginBottom: Spacing.md,
    backgroundColor: Palette.slate50,
  },
  nextStopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  nextStopSeqBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Palette.slate200,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  nextStopSeqText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.slate700,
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
    marginTop: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
    ...Platform.select({
      web: {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999999,
      },
    }),
  },
  modalSheet: {
    backgroundColor: Palette.white,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.lg,
    maxHeight: '85%',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    color: Palette.ink,
  },
  modalContext: {
    color: Palette.muted,
    marginTop: 2,
    marginBottom: Spacing.md,
  },
  modalOrderInfoCard: {
    backgroundColor: Palette.slate50,
    marginBottom: Spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalOrderNumber: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  modalCustName: {
    color: Palette.ink,
    marginTop: 4,
  },
  modalAddress: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 2,
  },
  modalPayment: {
    ...Typography.caption,
    color: Palette.slate700,
    fontWeight: '500',
    marginTop: 4,
  },
  itemsSummary: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
    gap: 2,
  },
  itemText: {
    fontSize: 12,
    color: Palette.slate700,
  },
  handoverCheckBlock: {
    gap: 12,
  },
  checkDoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Palette.emerald50,
    borderWidth: 1,
    borderColor: Palette.emerald200,
    borderRadius: Radius.md,
    padding: Spacing.sm,
  },
  checkDoneText: {
    fontSize: 12,
    color: Palette.emerald700,
    flex: 1,
    fontWeight: '500',
  },
  modalGuidance: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
  },
});
