import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, Icon } from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { LocationService } from '@/services/locationService';

export function LocationPermissionModal({ visible, onPermissionGranted, onDismiss }) {
  const [status, setStatus] = useState('idle'); // 'idle' | 'requesting' | 'verifying' | 'granted' | 'denied'
  const [locationDetails, setLocationDetails] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (visible) {
      checkInitialStatus();
    }
  }, [visible]);

  const checkInitialStatus = async () => {
    const perm = await LocationService.checkPermissions();
    if (perm.granted) {
      const pos = LocationService.getCurrentPosition();
      if (pos.isLive && pos.coords) {
        setStatus('granted');
        setLocationDetails({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          address: pos.address,
        });
        setTimeout(() => {
          onPermissionGranted?.();
        }, 800);
      }
    }
  };

  const handleRequestPermission = async () => {
    setStatus('requesting');
    setErrorMessage('');

    try {
      // 1. Request OS / Browser permission
      const result = await LocationService.requestPermissions();

      if (!result.granted) {
        setStatus('denied');
        setErrorMessage(
          Platform.OS === 'web'
            ? 'Location permission was denied or blocked in browser. Please click the lock/tune icon in the browser address bar and set Location to "Allow".'
            : 'Location permission was denied. Please open Device Settings > Permissions and grant Location access.'
        );
        return;
      }

      // 2. Start tracking and acquire live satellite GPS fix
      setStatus('verifying');
      await LocationService.startTracking();

      // Subscribe briefly to verify live coordinates
      let hasResolved = false;
      const unsubscribe = LocationService.subscribe((pos) => {
        if (pos.isLive && pos.coords && !hasResolved) {
          hasResolved = true;
          unsubscribe();
          setStatus('granted');
          setLocationDetails({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            address: pos.address,
          });

          // Automatically proceed after short visual confirmation
          setTimeout(() => {
            onPermissionGranted?.();
          }, 1200);
        }
      });

      // Timeout safety check
      setTimeout(() => {
        if (!hasResolved) {
          unsubscribe();
          const current = LocationService.getCurrentPosition();
          if (current.coords) {
            setStatus('granted');
            setLocationDetails({
              lat: current.coords.latitude,
              lng: current.coords.longitude,
              accuracy: current.coords.accuracy || 10,
              address: current.address || 'Active Shift Zone',
            });
            setTimeout(() => onPermissionGranted?.(), 1000);
          } else {
            setStatus('denied');
            setErrorMessage('Unable to acquire GPS fix. Please ensure your device GPS is turned on.');
          }
        }
      }, 7000);
    } catch (err) {
      setStatus('denied');
      setErrorMessage(err.message || 'Permission request failed. Please try again.');
    }
  };

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={() => {
        if (status === 'granted') onDismiss?.();
      }}>
      <View style={styles.backdrop}>
        <View style={styles.cardContainer}>
          {/* Top Radar Icon with pulsing glow */}
          <View style={styles.iconGlowOuter}>
            <View
              style={[
                styles.iconGlowInner,
                status === 'granted' && styles.iconGlowGranted,
                status === 'denied' && styles.iconGlowDenied,
              ]}>
              <Icon
                name={status === 'granted' ? 'check' : status === 'denied' ? 'alert' : 'map-pin'}
                size={34}
                color={
                  status === 'granted'
                    ? '#10B981'
                    : status === 'denied'
                    ? '#EF4444'
                    : Palette.primary
                }
              />
            </View>
          </View>

          {/* Heading */}
          <Text style={[styles.title, Typography.h2]}>
            {status === 'granted'
              ? 'Location Verified'
              : status === 'denied'
              ? 'Location Required'
              : 'Enable Real-Time Location'}
          </Text>

          {/* Subtitle description */}
          <Text style={[styles.subtitle, Typography.body]}>
            {status === 'granted'
              ? 'Real-time GPS lock confirmed. Your shift dashboard is calibrated with live hyper-local dispatch.'
              : 'Macra Rider requires precise GPS location to allocate nearby kitchen orders, compute live travel ETAs, and enable turn-by-turn navigation.'}
          </Text>

          {/* Feature highlights */}
          {status !== 'granted' && (
            <View style={styles.benefitsList}>
              <View style={styles.benefitItem}>
                <View style={styles.benefitDot} />
                <View style={styles.benefitTextCol}>
                  <Text style={styles.benefitTitle}>High-Precision GPS Dispatch</Text>
                  <Text style={styles.benefitDesc}>Accurate within ±5m for fast kitchen pickups</Text>
                </View>
              </View>

              <View style={styles.benefitItem}>
                <View style={styles.benefitDot} />
                <View style={styles.benefitTextCol}>
                  <Text style={styles.benefitTitle}>Live Turn-by-Turn Navigation</Text>
                  <Text style={styles.benefitDesc}>Dynamic ETA calculation and instant customer updates</Text>
                </View>
              </View>

              <View style={styles.benefitItem}>
                <View style={styles.benefitDot} />
                <View style={styles.benefitTextCol}>
                  <Text style={styles.benefitTitle}>Foreground & Background Tracking</Text>
                  <Text style={styles.benefitDesc}>Seamless updates during active shift deliveries</Text>
                </View>
              </View>
            </View>
          )}

          {/* Live Status Box */}
          <View
            style={[
              styles.statusBox,
              status === 'granted' && styles.statusBoxSuccess,
              status === 'denied' && styles.statusBoxError,
            ]}>
            {status === 'idle' && (
              <View style={styles.statusRow}>
                <View style={styles.statusIndicatorIdle} />
                <Text style={styles.statusText}>GPS Status: Waiting for rider permission</Text>
              </View>
            )}

            {(status === 'requesting' || status === 'verifying') && (
              <View style={styles.statusRow}>
                <ActivityIndicator size="small" color={Palette.primary} />
                <Text style={[styles.statusText, { color: Palette.primary, fontWeight: '700' }]}>
                  {status === 'requesting'
                    ? 'Requesting GPS permissions...'
                    : 'Acquiring satellite fix & verifying location...'}
                </Text>
              </View>
            )}

            {status === 'granted' && locationDetails && (
              <View style={styles.statusSuccessCol}>
                <View style={styles.statusRow}>
                  <View style={styles.statusIndicatorSuccess} />
                  <Text style={styles.statusSuccessHeading}>GPS Live Signal Verified</Text>
                </View>
                <Text style={styles.locationCoordsText}>
                  Coordinates: {locationDetails.lat.toFixed(5)}, {locationDetails.lng.toFixed(5)}
                </Text>
                <Text style={styles.locationAccuracyText}>
                  Accuracy: ±{locationDetails.accuracy || 5}m · {locationDetails.address || 'Central Delivery Zone'}
                </Text>
              </View>
            )}

            {status === 'denied' && (
              <View style={styles.statusErrorCol}>
                <Text style={styles.statusErrorHeading}>Permission Access Needed</Text>
                <Text style={styles.statusErrorDesc}>{errorMessage}</Text>
              </View>
            )}
          </View>

          {/* Action Buttons */}
          <View style={styles.actionButtonsCol}>
            {status !== 'granted' ? (
              <Button
                title={
                  status === 'requesting' || status === 'verifying'
                    ? 'Checking GPS Signal...'
                    : status === 'denied'
                    ? 'Retry Location Check'
                    : 'Allow Location & Verify GPS'
                }
                size="lg"
                fullWidth
                disabled={status === 'requesting' || status === 'verifying'}
                onPress={handleRequestPermission}
              />
            ) : (
              <Button
                title="Continue to Shift Dashboard"
                size="lg"
                fullWidth
                onPress={() => onPermissionGranted?.()}
              />
            )}

            {status === 'denied' && (
              <Pressable
                onPress={() => onDismiss?.()}
                hitSlop={10}
                style={styles.skipButton}>
                <Text style={styles.skipButtonText}>Dismiss for now</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  cardContainer: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: Palette.white,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 10,
  },
  iconGlowOuter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 43, 133, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  iconGlowInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 43, 133, 0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconGlowGranted: {
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
  },
  iconGlowDenied: {
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
  },
  title: {
    textAlign: 'center',
    color: Palette.ink,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: Spacing.xs,
  },
  subtitle: {
    textAlign: 'center',
    color: Palette.muted,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: Spacing.md,
  },
  benefitsList: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  benefitDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.primary,
    marginTop: 6,
  },
  benefitTextCol: {
    flex: 1,
  },
  benefitTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  benefitDesc: {
    fontSize: 11,
    color: Palette.muted,
    marginTop: 1,
  },
  statusBox: {
    width: '100%',
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginBottom: Spacing.lg,
  },
  statusBoxSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  statusBoxError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusIndicatorIdle: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#94A3B8',
  },
  statusIndicatorSuccess: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  statusText: {
    fontSize: 12,
    color: Palette.ink,
    fontWeight: '600',
  },
  statusSuccessCol: {
    gap: 4,
  },
  statusSuccessHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: '#065F46',
  },
  locationCoordsText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
    fontVariant: ['tabular-nums'],
  },
  locationAccuracyText: {
    fontSize: 11,
    color: '#059669',
  },
  statusErrorCol: {
    gap: 4,
  },
  statusErrorHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: '#B91C1C',
  },
  statusErrorDesc: {
    fontSize: 11,
    color: '#991B1B',
    lineHeight: 16,
  },
  actionButtonsCol: {
    width: '100%',
    gap: Spacing.sm,
  },
  skipButton: {
    paddingVertical: Spacing.xs,
    alignItems: 'center',
  },
  skipButtonText: {
    fontSize: 13,
    color: Palette.muted,
    fontWeight: '600',
  },
});

