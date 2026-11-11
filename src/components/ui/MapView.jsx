import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { useRealtimeLocation } from '@/hooks/useRealtimeLocation';

export function MapView({
  destination = 'Green Table Kitchen',
  district = 'INDIRANAGAR',
  etaMinutes: defaultEta = 6,
  distanceKm: defaultDistance = 1.8,
  targetCoords,
  height = 200,
  style,
}) {
  const { coords, accuracy, isLive, isBackground, getDistanceTo, getEtaTo, network } =
    useRealtimeLocation();

  // Dynamic distance computation if targetCoords is passed
  const liveDistance = targetCoords
    ? getDistanceTo(targetCoords.latitude, targetCoords.longitude)
    : defaultDistance;

  const liveEta = targetCoords
    ? getEtaTo(targetCoords.latitude, targetCoords.longitude)
    : defaultEta;

  return (
    <View style={[styles.mapContainer, { height }, style]}>
      {/* Background Grid & Streets */}
      <View style={styles.gridOverlay}>
        {/* Road 1: 100 Feet Road */}
        <View style={styles.streetHorizontal}>
          <Text style={styles.streetName}>100 Feet Road</Text>
        </View>

        {/* Road 2: 12th Main Road */}
        <View style={styles.streetVertical}>
          <Text style={styles.streetNameVertical}>12th Main Road</Text>
        </View>

        {/* Park area */}
        <View style={styles.parkBlock}>
          <Text style={styles.parkLabel}>Defence Colony Park</Text>
        </View>

        {/* Route Path Polyline */}
        <View style={styles.routePolyline} />
      </View>

      {/* Top Map Header: District & Live GPS Status */}
      <View style={styles.topMapHeader}>
        <View style={styles.districtBadge}>
          <Text style={styles.districtText}>{district}</Text>
        </View>

        {/* Real-Time GPS Precision Badge */}
        <View style={styles.gpsLiveBadge}>
          <View style={[styles.liveDot, isBackground && styles.liveDotBackground]} />
          <Text style={styles.gpsLiveText}>
            GPS {isLive ? 'LIVE' : 'ACTIVE'} · ±{accuracy || 5}m
          </Text>
        </View>
      </View>

      {/* Real-time Coordinates Header */}
      <View style={styles.coordsBadge}>
        <Text style={styles.coordsText}>
          {coords?.latitude ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}` : '12.9784, 77.6408'}
          {network?.type ? ` · ${network.type}` : ''}
        </Text>
      </View>

      {/* Rider Marker Pin (Updates with Live GPS status) */}
      <View style={styles.riderPin}>
        <Text style={styles.riderPinIcon}>📍</Text>
      </View>

      {/* Destination Marker Pin */}
      <View style={styles.destinationPin}>
        <View style={styles.destPinOuter}>
          <View style={styles.destPinInner} />
        </View>
        <View style={styles.destBubble}>
          <Text style={styles.destBubbleText} numberOfLines={1}>
            {destination}
          </Text>
        </View>
      </View>

      {/* Bottom Route Summary Chip with Real-time Distance & ETA */}
      <View style={styles.bottomRouteChip}>
        <Text style={styles.routeChipText}>
          {liveDistance || defaultDistance} km via 12th Main • {liveEta || defaultEta} min
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    width: '100%',
    backgroundColor: '#F5F6F8',
    borderRadius: Radius.lg,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: Palette.line,
  },
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  streetHorizontal: {
    position: 'absolute',
    top: '45%',
    left: 0,
    right: 0,
    height: 24,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  streetVertical: {
    position: 'absolute',
    left: '38%',
    top: 0,
    bottom: 0,
    width: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    paddingVertical: 12,
  },
  streetName: {
    fontSize: 9,
    fontWeight: '700',
    color: '#8A9B93',
    letterSpacing: 0.5,
  },
  streetNameVertical: {
    fontSize: 8,
    fontWeight: '700',
    color: '#8A9B93',
    transform: [{ rotate: '90deg' }],
  },
  parkBlock: {
    position: 'absolute',
    right: 16,
    top: 16,
    width: 120,
    height: 60,
    backgroundColor: '#EAECEF',
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: '#D8DCE0',
    padding: 6,
  },
  parkLabel: {
    fontSize: 9,
    color: Palette.muted,
    fontWeight: '600',
  },
  routePolyline: {
    position: 'absolute',
    left: '20%',
    top: '46%',
    width: '55%',
    height: 5,
    backgroundColor: Palette.primary,
    borderRadius: 3,
  },
  topMapHeader: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  districtBadge: {
    backgroundColor: 'rgba(20, 45, 37, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  districtText: {
    color: Palette.white,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  gpsLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  liveDotBackground: {
    backgroundColor: '#3B82F6',
  },
  gpsLiveText: {
    color: '#0F172A',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  coordsBadge: {
    position: 'absolute',
    top: 36,
    right: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    zIndex: 10,
  },
  coordsText: {
    fontSize: 8,
    fontWeight: '600',
    color: Palette.muted,
    fontVariant: ['tabular-nums'],
  },
  riderPin: {
    position: 'absolute',
    left: '18%',
    top: '38%',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.white,
    zIndex: 5,
  },
  riderPinIcon: {
    fontSize: 14,
    color: Palette.white,
  },
  destinationPin: {
    position: 'absolute',
    left: '70%',
    top: '32%',
    alignItems: 'center',
    zIndex: 5,
  },
  destPinOuter: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 43, 133, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  destPinInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.primary,
  },
  destBubble: {
    backgroundColor: Palette.ink,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    marginTop: 4,
    maxWidth: 130,
  },
  destBubbleText: {
    color: Palette.white,
    fontSize: 10,
    fontWeight: '700',
  },
  bottomRouteChip: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.line,
    zIndex: 10,
  },
  routeChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
});
