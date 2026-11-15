import React, { useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Card } from './Card';
import { Icon } from './Icon';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useRealtimeLocation } from '@/hooks/useRealtimeLocation';
import { MapView } from './MapView';

export function MiniMapView({
  destination = 'Green Table Kitchen',
  destinationAddress = '',
  currentLocationName = '',
  originName = '',
  district = 'BEGUMPET',
  targetCoords,
  onPressExpand,
  style,
}) {
  const {
    coords,
    accuracy,
    isLive,
    address,
    displayAddress,
    suburb,
    city,
    syncTelemetry,
    getDistanceTo,
    getEtaTo,
  } = useRealtimeLocation();

  const [isMaximized, setIsMaximized] = useState(false);

  const distance = targetCoords && coords
    ? getDistanceTo(targetCoords.latitude, targetCoords.longitude)
    : 1.4;

  const eta = targetCoords && coords
    ? getEtaTo(targetCoords.latitude, targetCoords.longitude)
    : 5;

  const handleOpenNavigation = () => {
    let url;
    if (coords && targetCoords) {
      url = `https://www.google.com/maps/dir/?api=1&origin=${coords.latitude},${coords.longitude}&destination=${targetCoords.latitude},${targetCoords.longitude}&travelmode=two-wheeler`;
    } else if (targetCoords) {
      url = `https://www.google.com/maps/search/?api=1&query=${targetCoords.latitude},${targetCoords.longitude}`;
    } else {
      url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination)}`;
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank');
    } else {
      Linking.openURL(url).catch(() => {});
    }
  };

  const resolvedCurrentLocation =
    (currentLocationName && currentLocationName !== 'Hyderabad, Hyderabad' ? currentLocationName : '') ||
    (originName && originName !== 'Hyderabad, Hyderabad' ? originName : '') ||
    displayAddress ||
    address ||
    (suburb && city && suburb.toLowerCase() !== city.toLowerCase() ? `${suburb}, ${city}` : suburb || city || 'Current Location');

  return (
    <Card variant="flat" padding="none" style={[styles.container, style]}>
      {/* Header bar */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View
            style={[
              styles.liveDot,
              !isLive && styles.liveDotSearching,
              syncTelemetry?.status === 'traffic_idle' && styles.liveDotTraffic,
            ]}
          />
          <Text style={styles.titleText}>LIVE ROUTE RADAR</Text>
        </View>

        <View style={styles.headerRightActions}>
          <View style={styles.accuracyChip}>
            <Text style={styles.accuracyText}>
              {syncTelemetry?.statusLabel || (isLive ? `±${accuracy || 5}m HIGH ACCURACY` : 'CONNECTING GPS...')}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              if (onPressExpand) onPressExpand();
              setIsMaximized(true);
            }}
            hitSlop={8}
            style={({ pressed }) => [styles.maximizeBtn, pressed && styles.maximizeBtnPressed]}
            accessibilityRole="button"
            accessibilityLabel="Maximize map view">
            <Text style={styles.maximizeBtnIcon}>⛶</Text>
            <Text style={styles.maximizeBtnText}>Maximize</Text>
          </Pressable>
        </View>
      </View>

      {/* Real-Time Google Maps Route from Current Location to Destination */}
      <MapView
        destination={destination}
        destinationAddress={destinationAddress}
        currentLocationName={resolvedCurrentLocation}
        district={suburb ? suburb.toUpperCase() : district}
        targetCoords={targetCoords}
        height={190}
        isMini={true}
        showExternalLink={false}
        showMaximizeFab={true}
        isMaximized={isMaximized}
        onCloseMaximize={() => setIsMaximized(false)}
        onToggleMaximize={() => setIsMaximized((prev) => !prev)}
      />

      {/* Real-time Current Location to Destination Summary Footer */}
      <View style={styles.footer}>
        <View style={styles.routePointsBox}>
          {/* Current Location */}
          <View style={styles.pointRow}>
            <View style={styles.pointIndicatorOrigin}>
              <View style={styles.pointDotOrigin} />
            </View>
            <View style={styles.pointTextCol}>
              <Text style={styles.pointLabel}>CURRENT LOCATION</Text>
              <Text style={styles.pointValue} numberOfLines={1}>
                {resolvedCurrentLocation}
              </Text>
            </View>
          </View>

          {/* Destination */}
          <View style={[styles.pointRow, { marginTop: 6 }]}>
            <View style={styles.pointIndicatorDest}>
              <View style={styles.pointDotDest} />
            </View>
            <View style={styles.pointTextCol}>
              <Text style={styles.pointLabel}>DESTINATION</Text>
              <Text style={styles.pointValue} numberOfLines={1}>
                {destination} {destinationAddress ? `· ${destinationAddress}` : ''}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.footerActionRow}>
          <View style={styles.metricsBadge}>
            <Text style={styles.metricsBold}>
              {distance !== null ? `${distance} km` : '1.4 km'}
            </Text>
            <Text style={styles.metricsMuted}>
              · {eta !== null ? `${eta} min ETA` : '5 min ETA'}
            </Text>
          </View>

          <Pressable
            onPress={handleOpenNavigation}
            hitSlop={8}
            style={({ pressed }) => [styles.navigateBtn, pressed && styles.navigateBtnPressed]}
            accessibilityRole="link"
            accessibilityLabel="Open live navigation in Google Maps">
            <Text style={styles.navigateBtnText}>Google Maps ↗</Text>
          </Pressable>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: Palette.line,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  liveDotSearching: {
    backgroundColor: '#F59E0B',
  },
  liveDotTraffic: {
    backgroundColor: '#64748B',
  },
  titleText: {
    fontSize: 10,
    fontWeight: '800',
    color: Palette.ink,
    letterSpacing: 0.8,
  },
  accuracyChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  accuracyText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#0F766E',
    letterSpacing: 0.3,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  maximizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: Radius.sm,
    boxShadow: '0 1px 3px rgba(0, 0, 0, 0.08)',
  },
  maximizeBtnPressed: {
    backgroundColor: '#F1F5F9',
    transform: [{ scale: 0.96 }],
  },
  maximizeBtnIcon: {
    fontSize: 10,
    fontWeight: '900',
    color: '#0F172A',
  },
  maximizeBtnText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.2,
  },
  footer: {
    padding: Spacing.md,
    gap: Spacing.xs,
    backgroundColor: Palette.white,
  },
  routePointsBox: {
    gap: 4,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pointIndicatorOrigin: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  pointDotOrigin: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  pointIndicatorDest: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FDF2F8',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FBCFE8',
  },
  pointDotDest: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF2B85',
  },
  pointTextCol: {
    flex: 1,
  },
  pointLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    color: Palette.muted,
    letterSpacing: 0.5,
  },
  pointValue: {
    fontSize: 11.5,
    fontWeight: '700',
    color: Palette.ink,
    marginTop: 0.5,
  },
  footerActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  metricsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metricsBold: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.primary,
  },
  metricsMuted: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.muted,
  },
  navigateBtn: {
    backgroundColor: '#FF2B85',
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    boxShadow: '0 2px 8px rgba(255, 43, 133, 0.38)',
  },
  navigateBtnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  navigateBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
});
