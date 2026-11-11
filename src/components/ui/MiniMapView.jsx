import React from 'react';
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
  district = 'BEGUMPET',
  targetCoords,
  onPressExpand,
  style,
}) {
  const { coords, accuracy, isLive, address, suburb, city, syncTelemetry, getDistanceTo, getEtaTo } =
    useRealtimeLocation();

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

  const displayAddress = suburb && city
    ? `${suburb}, ${city}`
    : address || (coords ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}` : 'Acquiring satellite lock...');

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

        <View style={styles.accuracyChip}>
          <Text style={styles.accuracyText}>
            {syncTelemetry?.statusLabel || (isLive ? `±${accuracy || 5}m HIGH ACCURACY` : 'CONNECTING GPS...')}
          </Text>
        </View>
      </View>

      {/* Embedded Google / 3D Polygon Map with Speech Bubble Callout */}
      <MapView
        destination={destination}
        district={district}
        targetCoords={targetCoords}
        height={185}
        isMini={true}
        showExternalLink={false}
        calloutTitle="Order pickup point · Begumpet Metro"
        calloutSubtitle="Place the pin to your exact location"
      />

      {/* Real-time telemetry summary footer */}
      <View style={styles.footer}>
        <View style={styles.locationInfoRow}>
          <Icon name="map-pin" size={14} color={Palette.primary} />
          <View style={styles.addressCol}>
            <Text style={styles.addressLabel}>LIVE RIDER POSITION</Text>
            <Text style={styles.addressValue} numberOfLines={1}>
              {displayAddress}
            </Text>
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
  footer: {
    padding: Spacing.md,
    gap: Spacing.xs,
    backgroundColor: Palette.white,
  },
  locationInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  addressCol: {
    flex: 1,
  },
  addressLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: Palette.muted,
    letterSpacing: 0.6,
  },
  addressValue: {
    fontSize: 12,
    fontWeight: '700',
    color: Palette.ink,
    marginTop: 1,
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
    backgroundColor: Palette.ink,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  navigateBtnPressed: {
    opacity: 0.85,
  },
  navigateBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.white,
  },
});
