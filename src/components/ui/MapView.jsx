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
  distanceKm: defaultDistance = 1.4,
  targetCoords,
  height = 200,
  isMini = false,
  showExternalLink = true,
  style,
}) {
  const { coords, accuracy, isLive, isBackground, getDistanceTo, getEtaTo, network, suburb, city } =
    useRealtimeLocation();

  // Dynamic distance computation if targetCoords is passed
  const liveDistance = targetCoords && coords
    ? getDistanceTo(targetCoords.latitude, targetCoords.longitude)
    : defaultDistance;

  const liveEta = targetCoords && coords
    ? getEtaTo(targetCoords.latitude, targetCoords.longitude)
    : defaultEta;

  // External Google Maps directions URL (turn-by-turn two-wheeler dispatch route)
  const googleMapsNavUrl = useMemo(() => {
    if (coords && targetCoords) {
      return `https://www.google.com/maps/dir/?api=1&origin=${coords.latitude},${coords.longitude}&destination=${targetCoords.latitude},${targetCoords.longitude}&travelmode=two-wheeler`;
    }
    if (targetCoords) {
      return `https://www.google.com/maps/search/?api=1&query=${targetCoords.latitude},${targetCoords.longitude}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destination)}`;
  }, [coords, targetCoords, destination]);

  const handleOpenGoogleMaps = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(googleMapsNavUrl, '_blank');
    } else {
      Linking.openURL(googleMapsNavUrl).catch(() => {});
    }
  };

  // Google Maps embed URL for interactive web maps
  const googleMapsEmbedUrl = useMemo(() => {
    if (!coords) return null;
    if (targetCoords) {
      return `https://maps.google.com/maps?saddr=${coords.latitude},${coords.longitude}&daddr=${targetCoords.latitude},${targetCoords.longitude}&hl=en&z=15&output=embed`;
    }
    return `https://maps.google.com/maps?q=${coords.latitude},${coords.longitude}&hl=en&z=16&output=embed`;
  }, [coords, targetCoords]);

  const displayDistrict = (suburb || district || 'ZONE').toUpperCase();

  return (
    <View style={[styles.mapContainer, { height }, isMini && styles.miniMapContainer, style]}>
      {/* 1. Google Maps Embed on Web */}
      {Platform.OS === 'web' && googleMapsEmbedUrl ? (
        <View style={styles.webMapFrame}>
          <iframe
            src={googleMapsEmbedUrl}
            style={{
              width: '100%',
              height: '100%',
              border: 0,
              pointerEvents: isMini ? 'none' : 'auto',
            }}
            title="Google Maps Real-Time Navigation"
            loading="lazy"
            allowFullScreen={false}
            referrerPolicy="no-referrer-when-downgrade"
          />
        </View>
      ) : (
        /* Fallback / Native Vector Radar Map */
        <View style={styles.gridOverlay}>
          <View style={styles.streetHorizontal}>
            <Text style={styles.streetName}>Main Dispatch Corridor</Text>
          </View>
          <View style={styles.streetVertical}>
            <Text style={styles.streetNameVertical}>Commercial Ring Road</Text>
          </View>
          <View style={styles.parkBlock}>
            <Text style={styles.parkLabel}>Hub Park</Text>
          </View>
          <View style={styles.routePolyline} />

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
        </View>
      )}

      {/* Top Map Header: District & Google Maps Live GPS Status */}
      <View style={styles.topMapHeader}>
        <View style={styles.districtBadge}>
          <Text style={styles.districtText}>{displayDistrict}</Text>
        </View>

        {/* Real-Time Google Maps GPS Precision Badge */}
        <View style={styles.gpsLiveBadge}>
          <View
            style={[
              styles.liveDot,
              !isLive && styles.liveDotSearching,
              isBackground && styles.liveDotBackground,
            ]}
          />
          <Text style={styles.gpsLiveText}>
            {isLive ? `GOOGLE MAPS · ±${accuracy || 5}m` : 'ACQUIRING GPS...'}
          </Text>
        </View>
      </View>

      {/* Real-time Coordinates Badge */}
      <View style={styles.coordsBadge}>
        <Text style={styles.coordsText}>
          {coords ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}` : 'Connecting to GPS...'}
          {network?.type ? ` · ${network.type}` : ''}
        </Text>
      </View>

      {/* Bottom Route Summary Chip with Real-time Distance, ETA & Google Maps Link */}
      <View style={styles.bottomBarContainer}>
        <View style={styles.bottomRouteChip}>
          <Text style={styles.routeChipText}>
            {liveDistance !== null ? `${liveDistance} km` : `${defaultDistance} km`} • {liveEta !== null ? `${liveEta} min` : `${defaultEta} min`}
          </Text>
        </View>

        {showExternalLink && (
          <Pressable
            onPress={handleOpenGoogleMaps}
            hitSlop={8}
            style={styles.navButton}
            accessibilityRole="link"
            accessibilityLabel={`Open turn-by-turn directions to ${destination} on Google Maps`}>
            <Text style={styles.navButtonText}>Google Maps ↗</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    width: '100%',
    backgroundColor: '#E5E7EB',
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
    backgroundColor: '#E5E7EB',
  },
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#F3F4F6',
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
    backgroundColor: 'rgba(20, 45, 37, 0.9)',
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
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
