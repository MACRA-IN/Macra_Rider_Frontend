import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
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
  ResponsiveContainer,
} from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';
import { mockCompletedAssignments, mockRider } from '@/services/mockData';

export default function ProfileScreen() {
  const router = useRouter();
  const { logout, rider } = useAuth();

  const [isOnline, setIsOnline] = useState(true);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const currentRider = rider || mockRider;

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
            title="Partner profile"
            subtitle={`${currentRider.serviceZone} · Shift console`}
            rightAction={
              <Badge
                label="Verified partner"
                variant="accepted"
                dot
                size="sm"
              />
            }
          />
        }>
        <View style={styles.content}>
          {/* Profile Card Header */}
          <Card variant="flat" padding="lg" style={styles.profileCard}>
            <View style={styles.profileRow}>
              <View style={styles.avatarBig}>
                <Text style={styles.avatarText}>{currentRider.initials || 'AR'}</Text>
                <View
                  style={[
                    styles.onlineBadgeDot,
                    { backgroundColor: isOnline ? Palette.emerald600 : Palette.slate400 },
                  ]}
                />
              </View>

              <View style={styles.profileInfoCol}>
                <Text style={[styles.riderName, Typography.h2]}>{currentRider.name}</Text>
                <Text style={[styles.riderId, Typography.caption]}>
                  Partner ID {currentRider.id} · {currentRider.city}
                </Text>

                <View style={styles.ratingBadge}>
                  <Icon name="star" size={13} color={Palette.amber500} />
                  <Text style={styles.ratingNum}>{currentRider.rating}</Text>
                  <Text style={styles.ratingCount}>({currentRider.totalDeliveries} trips)</Text>
                </View>
              </View>
            </View>
          </Card>

          {/* Availability Section */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, Typography.h3]}>Shift availability</Text>
          </View>

          <Card variant="flat" padding="md" style={styles.cardSpacing}>
            <View style={styles.availabilityRow}>
              <View style={styles.availabilityCol}>
                <View style={styles.statusDotRow}>
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: isOnline ? Palette.emerald600 : Palette.slate400 },
                    ]}
                  />
                  <Text style={styles.availabilityStatus}>
                    {isOnline ? 'Online · Receiving assignments' : 'Offline · Shift paused'}
                  </Text>
                </View>
                <Text style={styles.shiftHoursText}>
                  Scheduled shift · {currentRider.shiftHours}
                </Text>
              </View>

              <Pressable
                onPress={() => setIsOnline(!isOnline)}
                hitSlop={8}
                style={[
                  styles.customSwitchTrack,
                  { backgroundColor: isOnline ? Palette.emerald600 : Palette.slate300 },
                ]}
                accessibilityRole="switch"
                accessibilityState={{ checked: isOnline }}
                accessibilityLabel="Partner availability switch">
                <View
                  style={[
                    styles.customSwitchThumb,
                    isOnline ? styles.customSwitchThumbOn : styles.customSwitchThumbOff,
                  ]}
                />
              </Pressable>
            </View>
          </Card>

          {/* Partner Details Section */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, Typography.h3]}>Account details</Text>
          </View>

          <Card variant="flat" padding="md" style={styles.cardSpacing}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Mobile number</Text>
              <Text style={styles.detailValue}>{currentRider.phone}</Text>
            </View>
            <View style={styles.rowDivider} />

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Zone assignment</Text>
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
              <Text style={styles.detailLabel}>
                Emergency contact · {currentRider.emergencyContact.name}
              </Text>
              <Text style={styles.detailValue}>{currentRider.emergencyContact.phone}</Text>
            </View>
          </Card>

          {/* Today's History */}
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.sectionTitle, Typography.h3]}>Today’s completions</Text>
            <Text style={styles.historySummaryText}>
              {currentRider.todayMetrics.delivered} delivered · 4 assignments
            </Text>
          </View>

          <View style={styles.historyList}>
            {/* Active completed batch A-072 */}
            <Card variant="flat" padding="md" style={styles.historyCard}>
              <View style={styles.historyTopRow}>
                <Text style={styles.historyKitchen}>Green Table Kitchen</Text>
                <Badge label="Delivered" variant="completed" size="sm" />
              </View>
              <Text style={styles.historyMeta}>A-072 · 2 orders · 12:56 PM</Text>
              <Text style={styles.historyOrderIds}>#MR-1042 · #MR-1043</Text>
            </Card>

            {mockCompletedAssignments.map((asg) => (
              <Card key={asg.id} variant="flat" padding="md" style={styles.historyCard}>
                <View style={styles.historyTopRow}>
                  <Text style={styles.historyKitchen}>{asg.kitchen}</Text>
                  <Badge label="Delivered" variant="completed" size="sm" />
                </View>
                <Text style={styles.historyMeta}>
                  {asg.id} · {asg.ordersCount} orders · {asg.completedAt}
                </Text>
                <Text style={styles.historyOrderIds}>{asg.orderIds.join(' · ')}</Text>
              </Card>
            ))}
          </View>

          {/* Support Section */}
          <Card variant="flat" padding="md" style={styles.supportCard}>
            <Pressable
              onPress={() => alert('Macra Partner Support: 080 4123 8920')}
              style={styles.supportRow}>
              <View>
                <Text style={[styles.supportTitle, Typography.bodyBold]}>Partner support</Text>
                <Text style={styles.supportSub}>Dispute resolution, shift queries and safety hotline</Text>
              </View>
              <Icon name="chevron-right" size={16} color={Palette.muted} />
            </Pressable>
          </Card>

          {/* Logout Action */}
          <View style={styles.logoutWrapper}>
            <Button
              title="Sign out of shift"
              variant="destructive"
              size="lg"
              fullWidth
              onPress={() => setShowLogoutModal(true)}
              leftIcon={<Icon name="power" size={16} color={Palette.redError} />}
            />
            <Text style={styles.versionText}>Macra Rider · Console v1.0.0</Text>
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
            style={styles.modalDialog}
            onPress={(e) => e.stopPropagation()}>
            <View style={styles.powerCircle}>
              <Icon name="power" size={24} color={Palette.redError} />
            </View>

            <Text style={[styles.dialogTitle, Typography.h2]}>End active session?</Text>
            <Text style={styles.dialogDescription}>
              Signing out pauses your current shift and sets your status to offline.
            </Text>

            <View style={styles.dialogActions}>
              <Button
                title="Sign out"
                variant="destructive"
                size="lg"
                fullWidth
                onPress={handleConfirmLogout}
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
  rootWrapper: {
    flex: 1,
    position: 'relative',
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.massive,
  },
  profileCard: {
    marginBottom: Spacing.lg,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarBig: {
    width: 52,
    height: 52,
    borderRadius: Radius.full,
    backgroundColor: Palette.slate900,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarText: {
    color: Palette.white,
    fontWeight: '600',
    fontSize: 18,
  },
  onlineBadgeDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: Palette.white,
  },
  profileInfoCol: {
    marginLeft: 14,
    flex: 1,
  },
  riderName: {
    color: Palette.ink,
  },
  riderId: {
    color: Palette.muted,
    marginTop: 1,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  ratingNum: {
    fontSize: 13,
    fontWeight: '600',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  ratingCount: {
    ...Typography.caption,
    color: Palette.muted,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.xs,
  },
  sectionTitle: {
    color: Palette.ink,
  },
  historySummaryText: {
    ...Typography.caption,
    color: Palette.muted,
  },
  cardSpacing: {
    marginBottom: Spacing.lg,
  },
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  availabilityCol: {
    flex: 1,
  },
  statusDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  availabilityStatus: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.ink,
  },
  shiftHoursText: {
    ...Typography.caption,
    color: Palette.muted,
    marginTop: 2,
  },
  customSwitchTrack: {
    width: 44,
    height: 24,
    borderRadius: 12,
    padding: 2,
    justifyContent: 'center',
  },
  customSwitchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Palette.white,
  },
  customSwitchThumbOn: {
    alignSelf: 'flex-end',
  },
  customSwitchThumbOff: {
    alignSelf: 'flex-start',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  detailLabel: {
    fontSize: 13,
    color: Palette.muted,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  rowDivider: {
    height: 1,
    backgroundColor: Palette.line,
    marginVertical: 8,
  },
  historyList: {
    gap: 8,
    marginBottom: Spacing.lg,
  },
  historyCard: {
    marginBottom: Spacing.xs,
  },
  historyTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  historyKitchen: {
    fontSize: 14,
    fontWeight: '600',
    color: Palette.ink,
  },
  historyMeta: {
    ...Typography.caption,
    color: Palette.muted,
  },
  historyOrderIds: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.accent,
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  supportCard: {
    marginBottom: Spacing.xl,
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
    gap: 10,
    alignItems: 'center',
  },
  versionText: {
    ...Typography.caption,
    color: Palette.muted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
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
        zIndex: 999999,
        width: '100vw',
        height: '100vh',
      },
    }),
  },
  modalDialog: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Palette.white,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Palette.line,
  },
  powerCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Palette.redSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  dialogTitle: {
    color: Palette.ink,
    textAlign: 'center',
    marginBottom: 6,
  },
  dialogDescription: {
    ...Typography.body,
    color: Palette.muted,
    textAlign: 'center',
    marginBottom: Spacing.xl,
    lineHeight: 20,
  },
  dialogActions: {
    width: '100%',
    gap: 8,
  },
});
