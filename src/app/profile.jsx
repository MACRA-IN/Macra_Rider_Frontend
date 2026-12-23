import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import {
  Badge,
  Button,
  Card,
  Header,
  Icon,
  ResponsiveContainer,
  RiderSkeleton,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Shadows } from '@/constants/shadows';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { ApiClient } from '@/services/apiClient';
import { normalizeRider } from '@/services/riderProfile';
import { useCompletedDeliveries } from '@/hooks/useCompletedDeliveries';

export default function ProfileScreen() {
  const router = useRouter();
  const { logout, rider } = useAuth();

  const [isOnline, setIsOnline] = useState(() => Boolean(rider?.isOnline));
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [liveStatus, setLiveStatus] = useState(null);
  const [liveProfile, setLiveProfile] = useState(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const { items: completedAssignments, deliveredOrders, loading: completedLoading, refresh: refreshCompleted } = useCompletedDeliveries();

  const loadProfileStatus = () => {
    ApiClient.raiders
      .getStatus()
      .then((status) => {
        if (status) {
          setLiveStatus(status);
          if (typeof status.isOnline === 'boolean') setIsOnline(status.isOnline);
        }
      })
      .catch(() => {});
    ApiClient.raiders
      .getMe()
      .then((me) => {
        if (me) {
          setLiveProfile(me);
          if (typeof me.isOnline === 'boolean') setIsOnline(me.isOnline);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadProfileStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfileStatus();
      refreshCompleted?.();
    }, [refreshCompleted])
  );

  const handleToggleAvailability = async () => {
    if (savingAvailability) return;
    const next = !isOnline;
    const prev = isOnline;
    setIsOnline(next);
    setSavingAvailability(true);
    try {
      const updated = await ApiClient.raiders.updateAvailability(next);
      if (updated && typeof updated.isOnline === 'boolean') setIsOnline(updated.isOnline);
    } catch (err) {
      setIsOnline(prev);
      alert(err?.message || 'Could not update availability. Check your connection and try again.');
    } finally {
      setSavingAvailability(false);
    }
  };

  const currentRider = normalizeRider(liveProfile || rider);

  const handleConfirmLogout = () => {
    setShowLogoutModal(false);
    logout();
    router.replace('/splash');
  };

  return (
    <View style={styles.rootWrapper}>
      <ResponsiveContainer
        scrollable={true}
        header={
          <Header
            title="Your profile"
            subtitle="Verified rider profile and delivery summary."
            onRefresh={() => {
              loadProfileStatus();
              refreshCompleted?.();
            }}
            rightAction={
              <Badge
                label="VERIFIED RIDER"
                variant="accepted"
                dot
                size="sm"
              />
            }
          />
        }>
        <View style={styles.content}>
        {/* Profile Card Header from Figma */}
        <Card variant="highlighted" padding="lg" style={styles.profileCard}>
          <View style={styles.profileRow}>
            <View style={styles.avatarBig}>
              <Text style={styles.avatarText}>{currentRider.initials}</Text>
              <View
                style={[
                  styles.onlineBadgeDot,
                  { backgroundColor: isOnline ? Palette.primary : Palette.muted },
                ]}
              />
            </View>

            <View style={styles.profileInfoCol}>
              <Text style={[styles.riderName, Typography.h2]}>{currentRider.name}</Text>
              <Text style={[styles.riderId, Typography.caption]}>
                Rider ID {currentRider.id} · {currentRider.city}
              </Text>

              <View style={styles.ratingBadge}>
                <Text style={styles.starGlyph}>★</Text>
                <Text style={styles.ratingNum}>{currentRider.rating}</Text>
                <Text style={styles.ratingCount}>({liveStatus?.totalDeliveries ?? currentRider.totalDeliveries} trips)</Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Availability Section from Figma */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, Typography.h3]}>Availability</Text>
        </View>

        <Card variant="flat" padding="md" style={styles.cardSpacing}>
          <View style={styles.availabilityRow}>
            <View style={styles.availabilityCol}>
              <View style={styles.statusDotRow}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isOnline ? Palette.primary : Palette.muted },
                  ]}
                />
                <Text style={styles.availabilityStatus}>
                  {isOnline ? 'Online · Ready for assignments' : 'Offline · On break'}
                </Text>
              </View>
              <Text style={styles.shiftHoursText}>
                Today’s shift · {currentRider.shiftHours}
              </Text>
            </View>

            {/* Custom interactive toggle without browser/native green tints */}
            <Pressable
              onPress={handleToggleAvailability}
              disabled={savingAvailability}
              hitSlop={8}
              style={[
                styles.customSwitchTrack,
                { backgroundColor: isOnline ? Palette.primary : '#E5E7EB' },
              ]}
              accessibilityRole="switch"
              accessibilityState={{ checked: isOnline }}
              accessibilityLabel="Rider availability switch">
              <View
                style={[
                  styles.customSwitchThumb,
                  isOnline ? styles.customSwitchThumbOn : styles.customSwitchThumbOff,
                ]}
              />
            </Pressable>
          </View>
        </Card>

        {/* Rider Details Section from Figma */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, Typography.h3]}>Rider details</Text>
          <Pressable onPress={() => Linking.openURL('mailto:support@macra.in?subject=Macra%20Raider%20Profile%20Update').catch(() => {})}>
            <Text style={styles.editAction}>Contact Support</Text>
          </Pressable>
        </View>

        <Card variant="flat" padding="md" style={styles.cardSpacing}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Mobile number</Text>
            <Text style={styles.detailValue}>{currentRider.phone}</Text>
          </View>
          <View style={styles.rowDivider} />

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Service zone</Text>
            <Text style={styles.detailValue}>{currentRider.serviceZone}</Text>
          </View>
          <View style={styles.rowDivider} />

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Vehicle</Text>
            <Text style={styles.detailValue}>{currentRider.vehicleModel}</Text>
          </View>
          <View style={styles.rowDivider} />

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Registration</Text>
            <Text style={styles.detailValue}>{currentRider.vehicleRegistration}</Text>
          </View>
          <View style={styles.rowDivider} />

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Emergency contact</Text>
            <Text style={styles.detailValue}>
              {[currentRider.emergencyContact?.name, currentRider.emergencyContact?.phone]
                .filter((v) => v && v !== '—')
                .join(' · ') || 'Not added'}
            </Text>
          </View>
        </Card>

        {/* All completed deliveries (not only today's: today's numbers are on Home) */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, Typography.h3]}>Delivery history</Text>
          <Text style={styles.historySummaryText}>
            {deliveredOrders} {deliveredOrders === 1 ? 'order' : 'orders'} delivered · {completedAssignments.length} {completedAssignments.length === 1 ? 'trip' : 'trips'} in total
          </Text>
        </View>

        <View style={styles.historyList}>
          {completedLoading && completedAssignments.length === 0 && (
            <RiderSkeleton variant="list" />
          )}
          {!completedLoading && completedAssignments.length === 0 && (
            <Text style={styles.historyMeta}>No completed deliveries yet.</Text>
          )}
          {completedAssignments.map((asg) => (
            <Card key={asg.id} variant="flat" padding="md" style={styles.historyCard}>
              <View style={styles.historyTopRow}>
                <Text style={styles.historyKitchen}>{asg.kitchen}</Text>
                <Badge label="DELIVERED" variant="completed" size="sm" />
              </View>
              <Text style={styles.historyMeta}>
                {asg.id} · {asg.ordersCount} {asg.ordersCount === 1 ? 'order' : 'orders'} · {asg.completedAt}
              </Text>
              <Text style={styles.historyOrderIds}>{asg.orderIds.join(' · ')}</Text>
            </Card>
          ))}
        </View>

        {/* Support & Logout Section */}
        <Card variant="flat" padding="md" style={styles.supportCard}>
          <Pressable
            onPress={() => Linking.openURL('mailto:support@macra.in?subject=Macra%20Raider%20Support').catch(() => {})}
            style={styles.supportRow}>
            <View>
              <Text style={[styles.supportTitle, Typography.bodyBold]}>Rider support</Text>
              <Text style={styles.supportSub}>Contact Macra: support@macra.in</Text>
            </View>
            <Icon name="chevron-right" size={16} color={Palette.muted} />
          </Pressable>
        </Card>

        {/* Logout Action Button */}
        <View style={styles.logoutWrapper}>
          <Button
            title="Log out"
            variant="destructive"
            size="lg"
            fullWidth
            onPress={() => setShowLogoutModal(true)}
            leftIcon={<Icon name="power" size={16} color={Palette.redError} />}
          />
          <Text style={styles.versionText}>Macra Rider · v1.0.0</Text>
        </View>
      </View>
    </ResponsiveContainer>

    {/* Logout Confirmation Modal */}
    <Modal
      visible={showLogoutModal}
      transparent={true}
      animationType="fade"
      statusBarTranslucent={true}
      onRequestClose={() => setShowLogoutModal(false)}>
      <Pressable
        style={styles.modalBackdrop}
        onPress={() => setShowLogoutModal(false)}>
        <Pressable
          style={styles.modalCard}
          onPress={(e) => {
            if (Platform.OS === 'web') {
              e?.stopPropagation?.();
            }
          }}>
          <View style={styles.modalIconBox}>
            <Icon name="power" size={24} color={Palette.redError} />
          </View>

          <Text style={[styles.modalTitle, Typography.h2]}>Log out of Rider?</Text>
          <Text style={styles.modalDescription}>
            Are you sure you want to end your session? Your status will be set to offline and active shift paused.
          </Text>

          <View style={styles.modalButtons}>
            <Button
              title="Log out"
              variant="primary"
              size="lg"
              fullWidth
              onPress={handleConfirmLogout}
              style={{ backgroundColor: Palette.redError }}
            />
            <Button
              title="Cancel"
              variant="outline"
              size="lg"
              fullWidth
              onPress={() => setShowLogoutModal(false)}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.massive,
  },
  profileCard: {
    marginBottom: Spacing.lg,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarBig: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 2,
    borderColor: Palette.primary,
  },
  avatarText: {
    color: Palette.white,
    fontSize: 22,
    fontWeight: '800',
  },
  onlineBadgeDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: Palette.white,
  },
  profileInfoCol: {
    flex: 1,
  },
  riderName: {
    color: Palette.ink,
  },
  riderId: {
    color: Palette.muted,
    marginTop: 2,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  starGlyph: {
    color: '#D97706',
    fontSize: 12,
  },
  ratingNum: {
    color: '#B45309',
    fontWeight: '700',
    fontSize: 12,
  },
  ratingCount: {
    color: '#B45309',
    fontSize: 11,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: Spacing.sm,
    marginTop: Spacing.xs,
  },
  sectionTitle: {
    color: Palette.ink,
  },
  editAction: {
    ...Typography.bodyBold,
    color: Palette.primary,
    fontSize: 13,
  },
  cardSpacing: {
    marginBottom: Spacing.lg,
  },
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  customSwitchTrack: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 2,
    justifyContent: 'center',
  },
  customSwitchThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Palette.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.18,
    shadowRadius: 2,
    elevation: 3,
  },
  customSwitchThumbOn: {
    alignSelf: 'flex-end',
  },
  customSwitchThumbOff: {
    alignSelf: 'flex-start',
  },
  availabilityCol: {
    flex: 1,
  },
  statusDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  availabilityStatus: {
    fontSize: 14,
    fontWeight: '700',
    color: Palette.ink,
  },
  shiftHoursText: {
    ...Typography.caption,
    color: Palette.muted,
  },
  detailRow: {
    paddingVertical: 4,
  },
  detailLabel: {
    ...Typography.caption,
    color: Palette.muted,
  },
  detailValue: {
    ...Typography.bodyBold,
    color: Palette.ink,
    marginTop: 2,
    fontSize: 14,
  },
  rowDivider: {
    height: 1,
    backgroundColor: Palette.line,
    marginVertical: Spacing.xs,
  },
  historySummaryText: {
    ...Typography.caption,
    color: Palette.muted,
    marginBottom: Spacing.sm,
  },
  historyList: {
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  historyCard: {
    backgroundColor: Palette.white,
  },
  historyTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyKitchen: {
    ...Typography.bodyBold,
    color: Palette.ink,
  },
  historyMeta: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 2,
  },
  historyOrderIds: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.primary,
    marginTop: 2,
  },
  supportCard: {
    marginBottom: Spacing.lg,
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  supportTitle: {
    color: Palette.ink,
  },
  supportSub: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 2,
  },
  logoutWrapper: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.xxl,
  },
  versionText: {
    ...Typography.caption,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  rootWrapper: {
    flex: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(23, 25, 28, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
    ...Platform.select({
      web: {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100dvh',
        zIndex: 999999,
        cursor: 'default',
      },
      default: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
      },
    }),
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '90%',
    backgroundColor: Palette.white,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    ...Shadows.card,
  },
  modalIconBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Palette.redBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  modalTitle: {
    color: Palette.ink,
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },
  modalDescription: {
    ...Typography.bodyMedium,
    color: Palette.muted,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  modalButtons: {
    width: '100%',
    gap: Spacing.sm,
  },
});
