import React, { useMemo } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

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
  isMini = false,
  showExternalLink = true,
  style,
}) {
  const { coords, accuracy, isLive, isBackground, getDistanceTo, getEtaTo, network, address } =
    useRealtimeLocation();

  // Dynamic distance computation if targetCoords is passed
  const liveDistance = targetCoords && coords
    ? getDistanceTo(targetCoords.latitude, targetCoords.longitude)
    : defaultDistance;

  const liveEta = targetCoords && coords
    ? getEtaTo(targetCoords.latitude, targetCoords.longitude)
    : defaultEta;

  // External navigation URL (Google Maps directions from current position to destination)
  const navUrl = useMemo(() => {
    if (coords && targetCoords) {
      return `https://www.google.com/maps/dir/?api=1&origin=${coords.latitude},${coords.longitude}&destination=${targetCoords.latitude},${targetCoords.longitude}&travelmode=two-wheeler`;
    }
    if (targetCoords) {
      return `https://www.google.com/maps/search/?api=1&query=${targetCoords.latitude},${targetCoords.longitude}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination)}`;
  }, [coords, targetCoords, destination]);

  const handleOpenNav = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(navUrl, '_blank');
    } else {
      Linking.openURL(navUrl).catch(() => {});
    }
  };

  // OpenStreetMap embed URL for Web platform
  const osmUrl = useMemo(() => {
    if (!coords) return null;
    const deltaLat = isMini ? 0.0035 : 0.006;
    const deltaLon = isMini ? 0.0045 : 0.008;
    const minLon = (coords.longitude - deltaLon).toFixed(5);
    const minLat = (coords.latitude - deltaLat).toFixed(5);
    const maxLon = (coords.longitude + deltaLon).toFixed(5);
    const maxLat = (coords.latitude + deltaLat).toFixed(5);
    return `https://www.openstreetmap.org/export/embed.html?bbox=${minLon}%2C${minLat}%2C${maxLon}%2C${maxLat}&layer=mapnik&marker=${coords.latitude}%2C${coords.longitude}`;
  }, [coords, isMini]);

  return (
    <View style={[styles.mapContainer, { height }, isMini && styles.miniMapContainer, style]}>
      {/* 1. Real Map Tile View for Web */}
      {Platform.OS === 'web' && osmUrl ? (
        <View style={styles.webMapFrame}>
          <iframe
            src={osmUrl}
            style={{
              width: '100%',
              height: '100%',
              border: 0,
              filter: 'contrast(1.05) saturate(1.1)',
              pointerEvents: isMini ? 'none' : 'auto',
            }}
            title="Real-time Live GPS Map"
            loading="lazy"
          />
        </View>
      ) : (
        /* Fallback / Native Vector Radar Map */
        <View style={styles.gridOverlay}>
          <View style={styles.streetHorizontal}>
            <Text style={styles.streetName}>100 Feet Road</Text>
          </View>
          <View style={styles.streetVertical}>
            <Text style={styles.streetNameVertical}>12th Main Road</Text>
          </View>
          <View style={styles.parkBlock}>
            <Text style={styles.parkLabel}>Defence Colony Park</Text>
          </View>
          <View style={styles.routePolyline} />
        </View>
      )}

      {/* Top Map Header: District & Real-Time GPS Status */}
      <View style={styles.topMapHeader}>
        <View style={styles.districtBadge}>
          <Text style={styles.districtText}>{district}</Text>
        </View>

        {/* Real-Time GPS Precision Badge */}
        <View style={styles.gpsLiveBadge}>
          <View
            style={[
              styles.liveDot,
              !isLive && styles.liveDotSearching,
              isBackground && styles.liveDotBackground,
            ]}
          />
          <Text style={styles.gpsLiveText}>
            {isLive ? `GPS LIVE · ±${accuracy || 5}m` : 'ACQUIRING GPS...'}
          </Text>
        </View>
      </View>

      {/* Real-time Coordinates / Address Badge */}
      <View style={styles.coordsBadge}>
        <Text style={styles.coordsText}>
          {coords ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}` : 'Connecting to GPS...'}
          {network?.type ? ` · ${network.type}` : ''}
        </Text>
      </View>

      {/* Rider Marker Pin with Radar Pulse */}
      <View style={styles.riderPinContainer}>
        <View style={styles.riderPulseWave} />
        <View style={styles.riderPin}>
          <Text style={styles.riderPinIcon}>📍</Text>
        </View>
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

      {/* Bottom Route Summary Chip with Real-time Distance, ETA & Navigation Link */}
      <View style={styles.bottomBarContainer}>
        <View style={styles.bottomRouteChip}>
          <Text style={styles.routeChipText}>
            {liveDistance !== null ? `${liveDistance} km` : `${defaultDistance} km`} • {liveEta !== null ? `${liveEta} min` : `${defaultEta} min`}
          </Text>
        </View>

        {showExternalLink && (
          <Pressable
            onPress={handleOpenNav}
            hitSlop={8}
            style={styles.navButton}
            accessibilityRole="link"
            accessibilityLabel={`Navigate to ${destination} on Google Maps`}>
            <Text style={styles.navButtonText}>Navigate ↗</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    width: '100%',
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.lg,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: Palette.line,
  },
  miniMapContainer: {
    borderRadius: Radius.md,
  },
  webMapFrame: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#E2E8F0',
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
    backgroundColor: 'rgba(20, 45, 37, 0.88)',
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
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  liveDotSearching: {
    backgroundColor: '#F59E0B',
  },
  liveDotBackground: {
    backgroundColor: '#3B82F6',
  },
  gpsLiveText: {
    color: '#0F172A',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  coordsBadge: {
    position: 'absolute',
    top: 38,
    right: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    zIndex: 10,
  },
  coordsText: {
    fontSize: 8,
    fontWeight: '700',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  riderPinContainer: {
    position: 'absolute',
    left: '20%',
    top: '40%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 8,
  },
  riderPulseWave: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 43, 133, 0.22)',
  },
  riderPin: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Palette.white,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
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
    zIndex: 8,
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  destBubbleText: {
    color: Palette.white,
    fontSize: 10,
    fontWeight: '700',
  },
  bottomBarContainer: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  bottomRouteChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  routeChipText: {
    fontSize: 10,
    fontWeight: '800',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  navButton: {
    backgroundColor: Palette.ink,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  navButtonText: {
    color: Palette.white,
    fontSize: 10,
    fontWeight: '700',
  },
});
