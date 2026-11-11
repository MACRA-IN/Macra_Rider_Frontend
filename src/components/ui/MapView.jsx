import React, { useMemo, useState } from 'react';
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
  district = 'BEGUMPET',
  etaMinutes: defaultEta = 6,
  distanceKm: defaultDistance = 1.4,
  targetCoords,
  height = 240,
  isMini = false,
  showExternalLink = true,
  calloutTitle = 'Order will be delivered here',
  calloutSubtitle = 'Place the pin to your exact location',
  showCallout = true,
  showRecenterFab = true,
  showBottomLocationSheet = false,
  locationSheetTitle = 'Srinivasa Nagar',
  locationSheetSubtitle = 'Ameerpet, Srinivasa Nagar, Hyderabad',
  onConfirmLocation,
  mapMode = 'polygon', // 'polygon' | 'satellite' | 'hybrid'
  style,
}) {
  const {
    coords,
    accuracy,
    isLive,
    isBackground,
    getDistanceTo,
    getEtaTo,
    network,
    suburb,
    city,
    address,
    syncTelemetry,
  } = useRealtimeLocation();

  const [activeMode, setActiveMode] = useState(mapMode);
  const [recenterPulse, setRecenterPulse] = useState(false);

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

  const handleRecenter = () => {
    setRecenterPulse(true);
    setTimeout(() => setRecenterPulse(false), 1200);
  };

  // Google Maps embed URL for interactive web maps with clean cropping to remove @2026 / Terms watermark
  const googleMapsEmbedUrl = useMemo(() => {
    if (!coords) return null;
    if (targetCoords) {
      return `https://maps.google.com/maps?saddr=${coords.latitude},${coords.longitude}&daddr=${targetCoords.latitude},${targetCoords.longitude}&hl=en&z=17&output=embed`;
    }
    return `https://maps.google.com/maps?q=${coords.latitude},${coords.longitude}&hl=en&z=17&output=embed`;
  }, [coords, targetCoords]);

  const displayDistrict = (suburb || district || 'BEGUMPET').toUpperCase();
  const resolvedSheetTitle = suburb ? (suburb === 'Begumpet' ? 'Srinivasa Nagar' : suburb) : locationSheetTitle;
  const resolvedSheetSubtitle = address || locationSheetSubtitle;

  return (
    <View style={[styles.mapContainer, { height }, isMini && styles.miniMapContainer, style]}>
      {/* MAP RENDERER */}
      {activeMode === 'google' && Platform.OS === 'web' && googleMapsEmbedUrl ? (
        /* Google Maps Web Embed with Bottom 38px Masked Out (Removes ©2026 Google / Terms bar) */
        <View style={styles.webMapFrame}>
          <iframe
            src={googleMapsEmbedUrl}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: 'calc(100% + 40px)', // Clip out bottom 40px to completely hide Google ©2026 watermark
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
        /* Accurate 3D Building Polygons & Vector Street Layer (Directly matching Figma / Uploaded Image) */
        <View style={styles.polygonMapCanvas}>
          {/* Main Road Corridor (Balkampet Rd) */}
          <View style={styles.balkampetRoad}>
            <Text style={styles.roadLabelVertical}>Balkampet Rd · బల్కంపేట్ రోడ్డు</Text>
          </View>

          {/* Secondary Cross Street */}
          <View style={styles.crossStreetHorizontal}>
            <Text style={styles.roadLabelHorizontal}>Shyam Nagar Lane</Text>
          </View>

          <View style={styles.crossStreetTop}>
            <Text style={styles.roadLabelHorizontal}>Ameerpet Main Rd</Text>
          </View>

          {/* 3D Extruded Building Polygons with Realistic Depth & Shading */}
          {/* Top Left: Frosting Hub CAKE FACTORY */}
          <View style={[styles.buildingPolygon, styles.bldgFrosting]}>
            <View style={styles.poiRow}>
              <View style={[styles.poiBadge, { backgroundColor: '#F97316' }]}>
                <Text style={styles.poiIcon}>🍰</Text>
              </View>
              <View style={styles.poiTextCol}>
                <Text style={styles.poiTitle}>Frosting Hub CAKE FACTORY</Text>
                <Text style={styles.poiSubtitle}>Ameerpet · Bakery</Text>
              </View>
            </View>
          </View>

          {/* Middle Left: Hi5 Laundromat */}
          <View style={[styles.buildingPolygon, styles.bldgHi5]}>
            <View style={styles.poiRow}>
              <View style={[styles.poiBadge, { backgroundColor: '#0284C7' }]}>
                <Text style={styles.poiIcon}>🧺</Text>
              </View>
              <View style={styles.poiTextCol}>
                <Text style={styles.poiTitle}>Hi5 Laundromat Ameerpet</Text>
                <Text style={styles.poiSubtitle}>Washer & dryer store</Text>
              </View>
            </View>
          </View>

          {/* Lower Left: Taaza Kitchen */}
          <View style={[styles.buildingPolygon, styles.bldgTaaza]}>
            <View style={styles.poiRow}>
              <View style={[styles.poiBadge, { backgroundColor: '#E11D48' }]}>
                <Text style={styles.poiIcon}>🍛</Text>
              </View>
              <View style={styles.poiTextCol}>
                <Text style={styles.poiTitle}>Taaza Kitchen</Text>
                <Text style={styles.poiTelugu}>తాజా కిచెన్</Text>
              </View>
            </View>
          </View>

          {/* Center: SDF GARMENTS (Direct delivery / pickup landmark from screenshot) */}
          <View style={[styles.buildingPolygon, styles.bldgSdf]}>
            <View style={styles.poiRow}>
              <View style={[styles.poiBadge, { backgroundColor: '#2563EB' }]}>
                <Text style={styles.poiIcon}>👕</Text>
              </View>
              <View style={styles.poiTextCol}>
                <Text style={styles.poiTitle}>SDF GARMENTS</Text>
                <Text style={styles.poiSubtitle}>Men's clothing store</Text>
              </View>
            </View>
          </View>

          {/* Right Top: Singh's Roti & Paratha */}
          <View style={[styles.buildingPolygon, styles.bldgSinghs]}>
            <View style={styles.poiRow}>
              <View style={[styles.poiBadge, { backgroundColor: '#64748B' }]}>
                <Text style={styles.poiIcon}>🥖</Text>
              </View>
              <View style={styles.poiTextCol}>
                <Text style={styles.poiTitle}>Singh's Roti & Paratha</Text>
                <Text style={styles.poiTelugu}>సింగ్స్ ఫాస్ట్ ఫుడ్</Text>
              </View>
            </View>
          </View>

          {/* Right Middle: Optician / Commercial Block */}
          <View style={[styles.buildingPolygon, styles.bldgOptician]}>
            <View style={styles.poiRow}>
              <View style={[styles.poiBadge, { backgroundColor: '#0EA5E9' }]}>
                <Text style={styles.poiIcon}>👓</Text>
              </View>
              <View style={styles.poiTextCol}>
                <Text style={styles.poiTitle}>Myspec Opticals</Text>
              </View>
            </View>
          </View>

          {/* Bottom Corridor: Siddhi Cabs */}
          <View style={[styles.buildingPolygon, styles.bldgSiddhi]}>
            <View style={styles.poiRow}>
              <View style={[styles.poiBadge, { backgroundColor: '#475569' }]}>
                <Text style={styles.poiIcon}>🚗</Text>
              </View>
              <Text style={styles.poiTitle}>Siddhi cabs</Text>
            </View>
          </View>

          {/* Dispatch Route Polyline */}
          <View style={styles.routeGuideline} />
        </View>
      )}

      {/* CENTER PIN WITH FLOATING SPEECH BUBBLE & RADAR PULSE */}
      <View style={styles.centerPinAnchor}>
        {/* Floating Dark Speech Bubble Callout */}
        {showCallout && (
          <View style={styles.speechBubbleWrapper}>
            <View style={styles.speechBubble}>
              <Text style={styles.speechBubbleTitle} numberOfLines={1}>
                {calloutTitle}
              </Text>
              <Text style={styles.speechBubbleSubtitle} numberOfLines={1}>
                {calloutSubtitle}
              </Text>
            </View>
            <View style={styles.speechBubbleTriangle} />
          </View>
        )}

        {/* Translucent Radar Circle Glow */}
        <View style={[styles.radarAuraCircle, recenterPulse && styles.radarAuraPulse]} />
        <View style={styles.radarAuraOuter} />

        {/* Core Magenta Pin with White Highlight */}
        <View style={styles.pinHead}>
          <View style={styles.pinWhiteInner} />
        </View>

        {/* Ground Pin Shadow */}
        <View style={styles.pinGroundShadow} />
      </View>

      {/* TOP HEADER: District, Live GPS Status & Calculated Movement Indicator */}
      <View style={styles.topMapHeader}>
        <View style={styles.districtBadge}>
          <Text style={styles.districtText}>{displayDistrict}</Text>
        </View>

        {/* Smart Calculated Movement & GPS Status Indicator */}
        <View style={styles.telemetryStatusBadge}>
          <View
            style={[
              styles.liveDot,
              !isLive && styles.liveDotSearching,
              syncTelemetry?.status === 'traffic_idle' && styles.liveDotTraffic,
              syncTelemetry?.status === 'moving_synced' && styles.liveDotMoving,
            ]}
          />
          <Text style={styles.telemetryStatusText}>
            {syncTelemetry?.statusLabel || (isLive ? `GPS ±${accuracy || 5}m` : 'ACQUIRING GPS...')}
          </Text>
        </View>
      </View>

      {/* TOP RIGHT: Real-time Coordinates & Map Mode Switcher */}
      <View style={styles.headerRightActions}>
        <Pressable
          onPress={() => setActiveMode((m) => (m === 'polygon' ? 'google' : 'polygon'))}
          style={styles.modeToggleBtn}
          accessibilityLabel="Switch between Polygon Vector and Google Maps view">
          <Text style={styles.modeToggleText}>
            {activeMode === 'polygon' ? '🗺️ Google' : '📐 3D Poly'}
          </Text>
        </Pressable>
      </View>

      {/* FLOATING TARGET GPS RE-CENTER FAB (⌖) */}
      {showRecenterFab && (
        <Pressable
          onPress={handleRecenter}
          hitSlop={8}
          style={({ pressed }) => [
            styles.recenterFab,
            pressed && styles.recenterFabPressed,
            recenterPulse && styles.recenterFabPulsing,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Recenter map to rider live GPS location">
          <Text style={styles.recenterIcon}>⌖</Text>
        </Pressable>
      )}

      {/* BOTTOM FLOATING SHEET (Shown in expanded/sheet view or on demand) */}
      {showBottomLocationSheet ? (
        <View style={styles.bottomLocationSheet}>
          <View style={styles.sheetInfoRow}>
            <View style={styles.sheetPinBox}>
              <Text style={styles.sheetPinIcon}>📍</Text>
            </View>
            <View style={styles.sheetTextCol}>
              <Text style={styles.sheetTitle} numberOfLines={1}>
                {resolvedSheetTitle}
              </Text>
              <Text style={styles.sheetSubtitle} numberOfLines={1}>
                {resolvedSheetSubtitle}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={onConfirmLocation || handleOpenGoogleMaps}
            style={({ pressed }) => [styles.confirmBtn, pressed && styles.confirmBtnPressed]}>
            <Text style={styles.confirmBtnText}>Confirm Location</Text>
          </Pressable>
        </View>
      ) : (
        /* Bottom Compact Route Bar */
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
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    width: '100%',
    backgroundColor: '#F1EFEA',
    borderRadius: Radius.lg,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#E2DDD4',
  },
  miniMapContainer: {
    borderRadius: Radius.md,
  },
  webMapFrame: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
    backgroundColor: '#E5E7EB',
  },

  /* 3D BUILDING POLYGONS CANVAS */
  polygonMapCanvas: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#F3EFE9',
    overflow: 'hidden',
  },
  balkampetRoad: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: '28%',
    width: 64,
    backgroundColor: '#9FB5C4',
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderColor: '#8CA1B0',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  roadLabelVertical: {
    fontSize: 9,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: 0.6,
    transform: [{ rotate: '90deg' }],
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
  },
  crossStreetHorizontal: {
    position: 'absolute',
    top: '48%',
    left: 0,
    right: 0,
    height: 48,
    backgroundColor: '#A6BAC8',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderTopWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#94A8B6',
    zIndex: 1,
  },
  crossStreetTop: {
    position: 'absolute',
    top: 18,
    left: 0,
    right: '34%',
    height: 32,
    backgroundColor: '#AEC0CD',
    justifyContent: 'center',
    paddingHorizontal: 8,
    zIndex: 1,
  },
  roadLabelHorizontal: {
    fontSize: 8,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: 0.4,
  },

  /* 3D Building Blocks */
  buildingPolygon: {
    position: 'absolute',
    backgroundColor: '#FAF8F4',
    borderWidth: 1,
    borderColor: '#DED8CC',
    borderRadius: 4,
    padding: 6,
    shadowColor: '#7C7365',
    shadowOffset: { width: 3, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 3,
    zIndex: 2,
  },
  bldgFrosting: {
    top: 10,
    left: 10,
    width: '42%',
    height: 54,
  },
  bldgHi5: {
    top: 72,
    left: 12,
    width: '40%',
    height: 52,
  },
  bldgTaaza: {
    bottom: 58,
    left: 16,
    width: '36%',
    height: 48,
  },
  bldgSdf: {
    top: '38%',
    left: '28%',
    width: '38%',
    height: 56,
  },
  bldgSinghs: {
    top: 10,
    right: 6,
    width: '24%',
    height: 60,
  },
  bldgOptician: {
    top: 78,
    right: 6,
    width: '24%',
    height: 48,
  },
  bldgSiddhi: {
    bottom: 12,
    left: '26%',
    width: '34%',
    height: 32,
  },
  routeGuideline: {
    position: 'absolute',
    left: '46%',
    top: 0,
    bottom: '20%',
    width: 6,
    backgroundColor: '#3B82F6',
    opacity: 0.35,
    borderRadius: 3,
    zIndex: 1,
  },

  /* POI Markers */
  poiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  poiBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  poiIcon: {
    fontSize: 9,
  },
  poiTextCol: {
    flex: 1,
  },
  poiTitle: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#1E293B',
    lineHeight: 11,
  },
  poiSubtitle: {
    fontSize: 7.5,
    color: '#64748B',
    lineHeight: 10,
  },
  poiTelugu: {
    fontSize: 7.5,
    color: '#475569',
    fontWeight: '600',
  },

  /* CENTER PIN ANCHOR */
  centerPinAnchor: {
    position: 'absolute',
    top: '46%',
    left: '48%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    transform: [{ translateX: -16 }, { translateY: -40 }],
  },
  speechBubbleWrapper: {
    alignItems: 'center',
    marginBottom: 4,
  },
  speechBubble: {
    backgroundColor: '#161B26',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
    maxWidth: 240,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 5,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  speechBubbleTitle: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  speechBubbleSubtitle: {
    color: '#94A3B8',
    fontSize: 9,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 2,
  },
  speechBubbleTriangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 6,
    borderStyle: 'solid',
    backgroundColor: 'transparent',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#161B26',
    marginTop: -1,
  },
  radarAuraCircle: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(66, 133, 244, 0.18)',
    bottom: -6,
  },
  radarAuraPulse: {
    backgroundColor: 'rgba(255, 43, 133, 0.35)',
    transform: [{ scale: 1.3 }],
  },
  radarAuraOuter: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 43, 133, 0.18)',
    bottom: 6,
  },
  pinHead: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FF2B85',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    shadowColor: '#FF2B85',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.45,
    shadowRadius: 4,
    elevation: 5,
  },
  pinWhiteInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  pinGroundShadow: {
    width: 14,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    marginTop: 2,
  },

  /* HEADER & BADGES */
  topMapHeader: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 10,
  },
  districtBadge: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: Radius.sm,
  },
  districtText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  telemetryStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
    flexShrink: 1,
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
  liveDotMoving: {
    backgroundColor: '#FF2B85',
  },
  telemetryStatusText: {
    color: '#0F172A',
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  headerRightActions: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 10,
  },
  modeToggleBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modeToggleText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#1E293B',
  },

  /* RECENTER FAB */
  recenterFab: {
    position: 'absolute',
    right: 12,
    bottom: 46,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  recenterFabPressed: {
    backgroundColor: '#F1F5F9',
    transform: [{ scale: 0.95 }],
  },
  recenterFabPulsing: {
    borderColor: '#FF2B85',
    backgroundColor: '#FFEBF3',
  },
  recenterIcon: {
    fontSize: 18,
    color: '#0F172A',
    fontWeight: '900',
  },

  /* BOTTOM LOCATION SHEET (Matching uploaded screenshot) */
  bottomLocationSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 8,
    zIndex: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sheetInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  sheetPinBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetPinIcon: {
    fontSize: 18,
  },
  sheetTextCol: {
    flex: 1,
  },
  sheetTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  sheetSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  confirmBtn: {
    backgroundColor: '#FF2B85',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF2B85',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  confirmBtnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  /* COMPACT BOTTOM ROUTE BAR */
  bottomBarContainer: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  bottomRouteChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
    paddingVertical: 4.5,
    borderRadius: Radius.pill,
  },
  navButtonText: {
    color: Palette.white,
    fontSize: 10,
    fontWeight: '700',
  },
});
