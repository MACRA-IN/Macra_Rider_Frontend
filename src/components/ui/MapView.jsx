import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { useRealtimeLocation } from '@/hooks/useRealtimeLocation';

let WebView = null;
if (Platform.OS !== 'web') {
  try {
    WebView = require('react-native-webview').WebView;
  } catch (e) {
    console.warn('react-native-webview could not be loaded:', e);
  }
}

// Default Begumpet, Hyderabad coordinates
const DEFAULT_BEGUMPET_COORDS = {
  latitude: 17.4378,
  longitude: 78.4586,
};

export function MapView({
  destination = 'Green Table Kitchen',
  destinationAddress = '',
  currentLocationName = '',
  currentLocationCoords = null,
  originName = '',
  originCoords = null,
  district = 'BEGUMPET',
  etaMinutes: defaultEta = 4,
  distanceKm: defaultDistance = 1.2,
  targetCoords,
  height = 240,
  isMini = false,
  showExternalLink = true,
  calloutTitle = 'Order will be delivered here',
  calloutSubtitle = 'Place the pin to your exact location',
  showCallout = true,
  showRecenterFab = true,
  showMaximizeFab = true,
  showZonesFab = true,
  isMaximized: controlledIsMaximized,
  onCloseMaximize,
  onToggleMaximize,
  showBottomLocationSheet = false,
  locationSheetTitle = 'Srinivasa Nagar',
  locationSheetSubtitle = 'Ameerpet, Srinivasa Nagar, Hyderabad',
  onConfirmLocation,
  mapMode = 'google', // Pure Google Maps navigation
  mapType = 'roadmap', // 'roadmap' | 'satellite'
  style,
}) {
  const {
    coords,
    accuracy,
    isLive,
    getDistanceTo,
    getEtaTo,
    suburb,
    city,
    road,
    address,
    displayAddress,
    syncTelemetry,
  } = useRealtimeLocation();

  const [recenterPulse, setRecenterPulse] = useState(false);
  const [currentMapType, setCurrentMapType] = useState(mapType);
  const [showZones, setShowZones] = useState(true);
  const [internalIsMaximized, setInternalIsMaximized] = useState(false);
  const isMaximized = controlledIsMaximized !== undefined ? controlledIsMaximized : internalIsMaximized;
  const iframeRef = useRef(null);
  const iframeModalRef = useRef(null);
  const webviewRef = useRef(null);
  const webviewModalRef = useRef(null);
  const initialOriginRef = useRef(null);
  const hasLockedFirstGpsRef = useRef(false);

  const postToMap = (msg) => {
    try {
      if (Platform.OS === 'web') {
        iframeRef.current?.contentWindow?.postMessage(msg, '*');
        iframeModalRef.current?.contentWindow?.postMessage(msg, '*');
      } else {
        const json = JSON.stringify(msg);
        webviewRef.current?.postMessage(json);
        webviewModalRef.current?.postMessage(json);
      }
    } catch (e) {}
  };

  const handleToggleMaximize = () => {
    if (onToggleMaximize) {
      onToggleMaximize();
    } else {
      setInternalIsMaximized((prev) => !prev);
    }
  };

  const handleCloseModal = () => {
    if (onCloseMaximize) {
      onCloseMaximize();
    } else {
      setInternalIsMaximized(false);
    }
  };

  // Lock document body scroll on web when full screen modal is open so only the map can be panned
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      if (isMaximized) {
        const prevOverflow = document.body.style.overflow;
        const prevTouchAction = document.body.style.touchAction;
        document.body.style.overflow = 'hidden';
        document.body.style.touchAction = 'none';
        return () => {
          document.body.style.overflow = prevOverflow;
          document.body.style.touchAction = prevTouchAction;
        };
      }
    }
  }, [isMaximized]);

  // Exact Current Location calculation
  const resolvedCurrentLocationCoords =
    currentLocationCoords || originCoords || coords || DEFAULT_BEGUMPET_COORDS;
  const resolvedCurrentLocationName =
    (currentLocationName && currentLocationName !== 'Hyderabad, Hyderabad' ? currentLocationName : '') ||
    (originName && originName !== 'Hyderabad, Hyderabad' ? originName : '') ||
    displayAddress ||
    address ||
    (suburb && city && suburb.toLowerCase() !== city.toLowerCase() ? `${suburb}, ${city}` : suburb || city) ||
    (coords ? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}` : 'Current Location');

  // Dynamic distance computation from Current Location to Destination
  const liveDistance = targetCoords && resolvedCurrentLocationCoords
    ? getDistanceTo(targetCoords.latitude, targetCoords.longitude)
    : defaultDistance;

  const liveEta = targetCoords && resolvedCurrentLocationCoords
    ? getEtaTo(targetCoords.latitude, targetCoords.longitude)
    : defaultEta;

  // External Google Maps directions URL (turn-by-turn two-wheeler dispatch route from Current Location to Destination)
  const googleMapsNavUrl = useMemo(() => {
    const originLat = resolvedCurrentLocationCoords?.latitude || 17.3843;
    const originLng = resolvedCurrentLocationCoords?.longitude || 78.4583;

    if (targetCoords) {
      return `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${targetCoords.latitude},${targetCoords.longitude}&travelmode=two-wheeler`;
    }
    if (resolvedCurrentLocationCoords) {
      return `https://www.google.com/maps/search/?api=1&query=${originLat},${originLng}`;
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${destination}, India`)}`;
  }, [resolvedCurrentLocationCoords, targetCoords, destination]);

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
    postToMap({ type: 'RECENTER' });
  };

  const handleToggleMapType = () => {
    const next = currentMapType === 'satellite' ? 'roadmap' : 'satellite';
    setCurrentMapType(next);
    postToMap({ type: 'SWITCH_LAYER', mapType: next });
  };

  const handleToggleZones = () => {
    setShowZones((prev) => {
      const next = !prev;
      postToMap({ type: 'TOGGLE_ZONES', visible: next });
      return next;
    });
  };

  // Stable initial origin ref so the HTML string and WebView do not re-mount on every GPS tick
  if (!initialOriginRef.current && resolvedCurrentLocationCoords?.latitude) {
    initialOriginRef.current = {
      latitude: resolvedCurrentLocationCoords.latitude,
      longitude: resolvedCurrentLocationCoords.longitude,
    };
  }

  // Real-time position synchronization with interactive map via message passing (60fps smooth marker update)
  useEffect(() => {
    if (resolvedCurrentLocationCoords?.latitude && resolvedCurrentLocationCoords?.longitude) {
      const isFirst = !hasLockedFirstGpsRef.current;
      hasLockedFirstGpsRef.current = true;
      postToMap({
        type: 'UPDATE_COORDS',
        latitude: resolvedCurrentLocationCoords.latitude,
        longitude: resolvedCurrentLocationCoords.longitude,
        isFirstLock: isFirst,
      });
    }
  }, [resolvedCurrentLocationCoords?.latitude, resolvedCurrentLocationCoords?.longitude]);

  const sendCurrentCoords = () => {
    if (resolvedCurrentLocationCoords?.latitude && resolvedCurrentLocationCoords?.longitude) {
      postToMap({
        type: 'UPDATE_COORDS',
        latitude: resolvedCurrentLocationCoords.latitude,
        longitude: resolvedCurrentLocationCoords.longitude,
      });
    }
  };

  // Google Maps embed URL: Explicitly connects Current Location (saddr) to Destination (daddr)
  const googleMapsEmbedUrl = useMemo(() => {
    const originLat = resolvedCurrentLocationCoords?.latitude || 17.3843;
    const originLng = resolvedCurrentLocationCoords?.longitude || 78.4583;
    const mapTypeParam = currentMapType === 'satellite' ? '&t=k' : '';

    if (targetCoords) {
      return `https://maps.google.com/maps?saddr=${originLat},${originLng}&daddr=${targetCoords.latitude},${targetCoords.longitude}&hl=en&z=15${mapTypeParam}&output=embed`;
    }
    return `https://maps.google.com/maps?q=${originLat},${originLng}&hl=en&z=16${mapTypeParam}&output=embed`;
  }, [resolvedCurrentLocationCoords, targetCoords, currentMapType]);

  // High-performance 60fps pan/drag/zoom Leaflet interactive navigation map HTML
  const interactiveMapHtml = useMemo(() => {
    const originLat = initialOriginRef.current?.latitude || resolvedCurrentLocationCoords?.latitude || 17.4378;
    const originLng = initialOriginRef.current?.longitude || resolvedCurrentLocationCoords?.longitude || 78.4482;
    const destLat = targetCoords?.latitude || 17.4428;
    const destLng = targetCoords?.longitude || 78.4586;
    const destName = (destination || 'Green Table Kitchen').replace(/"/g, '\\"');
    const isSatellite = currentMapType === 'satellite';

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { box-sizing: border-box; }
    html, body {
      position: fixed;
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      overflow: hidden;
      touch-action: none;
    }
    #map {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      background: #0F172A;
      overflow: hidden;
      touch-action: pan-x pan-y pinch-zoom;
      -webkit-user-select: none;
      user-select: none;
    }
    .rider-pulse-marker {
      position: relative;
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .pulse-ring {
      position: absolute;
      width: 38px;
      height: 38px;
      border-radius: 50%;
      background: rgba(16, 185, 129, 0.4);
      animation: pulse 1.8s infinite ease-out;
    }
    .marker-dot {
      width: 18px;
      height: 18px;
      background: #10B981;
      border: 3px solid #FFFFFF;
      border-radius: 50%;
      box-shadow: 0 2px 8px rgba(0,0,0,0.45);
      z-index: 2;
    }
    @keyframes pulse {
      0% { transform: scale(0.6); opacity: 0.95; }
      100% { transform: scale(1.6); opacity: 0; }
    }
    .custom-rider-icon, .custom-dest-pin-icon {
      background: transparent !important;
      border: none !important;
    }
    .dest-pin-marker {
      position: relative;
      width: 28px;
      height: 40px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      filter: drop-shadow(0 2px 5px rgba(0,0,0,0.35));
    }
    .leaflet-control-zoom {
      border: none !important;
      box-shadow: 0 3px 10px rgba(0,0,0,0.2) !important;
      margin-right: 14px !important;
      margin-bottom: 220px !important;
    }
    .leaflet-control-zoom a {
      background: rgba(255, 255, 255, 0.96) !important;
      color: #0F172A !important;
      font-weight: 900 !important;
      font-size: 16px !important;
      border-radius: 8px !important;
      margin-bottom: 4px !important;
      border: 1px solid #CBD5E1 !important;
      width: 36px !important;
      height: 36px !important;
      line-height: 34px !important;
      text-align: center !important;
    }
    .leaflet-control-attribution {
      display: none !important;
    }
    .zone-badge-marker {
      background: transparent !important;
      border: none !important;
    }
    .zone-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px;
      border-radius: 12px;
      background: rgba(15, 23, 42, 0.88);
      backdrop-filter: blur(4px);
      box-shadow: 0 2px 6px rgba(0,0,0,0.35);
      white-space: nowrap;
      pointer-events: auto;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .zone-pill-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
    }
    .zone-pill-name {
      color: #FFFFFF;
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.3px;
    }
    .zone-pill-tag {
      font-size: 8.5px;
      font-weight: 700;
      padding: 1px 4px;
      border-radius: 4px;
      text-transform: uppercase;
    }
    .zone-popup-card {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      padding: 4px;
      min-width: 160px;
    }
    .zone-popup-title {
      font-size: 13px;
      font-weight: 800;
      color: #0F172A;
      margin-bottom: 2px;
    }
    .zone-popup-desc {
      font-size: 11px;
      color: #64748B;
      font-weight: 500;
      margin-bottom: 6px;
    }
    .zone-popup-chip {
      display: inline-block;
      font-size: 10px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 4px;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const originLat = ${originLat};
    const originLng = ${originLng};
    const destLat = ${destLat};
    const destLng = ${destLng};
    const destName = "${destName}";
    const isSatellite = ${isSatellite};

    // Official Google Maps Roadmap Tiles (Direct from Google Maps mt0-mt3 tile servers)
    const googleRoadmapLayer = L.tileLayer('https://{s}.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    });

    // Official Google Maps Hybrid Satellite Tiles (High-resolution Google satellite + road & landmark names)
    const googleSatelliteLayer = L.tileLayer('https://{s}.google.com/vt/lyrs=y&hl=en&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
    });

    const map = L.map('map', {
      center: [originLat, originLng],
      zoom: 15,
      zoomControl: true,
      layers: [isSatellite ? googleSatelliteLayer : googleRoadmapLayer],
      dragging: true,
      touchZoom: true,
      doubleClickZoom: true,
      scrollWheelZoom: true,
      tap: true,
    });

    map.zoomControl.setPosition('bottomright');

    const riderIcon = L.divIcon({
      className: 'custom-rider-icon',
      html: '<div class="rider-pulse-marker"><div class="pulse-ring"></div><div class="marker-dot"></div></div>',
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
    const riderMarker = L.marker([originLat, originLng], { icon: riderIcon, zIndexOffset: 1000 }).addTo(map);

    const destPinSvg = '<div class="dest-pin-marker">' +
      '<svg width="28" height="40" viewBox="0 0 28 40" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<ellipse cx="14" cy="38" rx="6" ry="2" fill="rgba(0,0,0,0.28)"/>' +
      '<path d="M14 0C6.268 0 0 6.268 0 14C0 24.5 14 38 14 38C14 38 28 24.5 28 14C28 6.268 21.732 0 14 0Z" fill="#EA4335"/>' +
      '<circle cx="14" cy="14" r="5" fill="#FFFFFF"/>' +
      '<circle cx="14" cy="14" r="2.5" fill="#B31412"/>' +
      '</svg>' +
      '</div>';

    const kitchenIcon = L.divIcon({
      className: 'custom-dest-pin-icon',
      html: destPinSvg,
      iconSize: [28, 40],
      iconAnchor: [14, 38],
      tooltipAnchor: [0, -36]
    });
    const kitchenMarker = L.marker([destLat, destLng], { icon: kitchenIcon, zIndexOffset: 900 }).addTo(map);
    kitchenMarker.bindTooltip(destName, { permanent: false, direction: 'top', offset: [0, -36] });

    const initialBounds = L.latLngBounds([[originLat, originLng], [destLat, destLng]]);
    map.fitBounds(initialBounds, { padding: [80, 80], maxZoom: 16 });

    let routeLine = null;

    const osrmUrl = 'https://router.project-osrm.org/route/v1/driving/' + originLng + ',' + originLat + ';' + destLng + ',' + destLat + '?overview=full&geometries=geojson';
    fetch(osrmUrl)
      .then(res => res.json())
      .then(data => {
        if (data && data.routes && data.routes.length > 0) {
          const coords = data.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
          routeLine = L.polyline(coords, {
            color: '#FF2B85',
            weight: 6,
            opacity: 0.95,
            lineJoin: 'round',
            lineCap: 'round',
          }).addTo(map);
        } else {
          fallbackLine();
        }
      })
      .catch(() => fallbackLine());

    function fallbackLine() {
      routeLine = L.polyline([[originLat, originLng], [destLat, destLng]], {
        color: '#FF2B85',
        weight: 5,
        opacity: 0.85,
        dashArray: '6, 8'
      }).addTo(map);
    }

    // ── Delivery Service Zones & Operational Geofences ──────────────────────
    const zonesLayerGroup = L.layerGroup();

    // 1. Dynamic Geofence around active rider position (3.0 km service radius)
    const dynamicGeofence = L.circle([originLat, originLng], {
      radius: 3000,
      color: '#FF2B85',
      weight: 1.5,
      dashArray: '5, 7',
      fillColor: '#FF2B85',
      fillOpacity: 0.05,
    });
    dynamicGeofence.bindPopup(
      '<div class="zone-popup-card">' +
      '<div class="zone-popup-title">Active Service Geofence</div>' +
      '<div class="zone-popup-desc">3.0 km active dispatch perimeter centered on your position.</div>' +
      '<span class="zone-popup-chip" style="background:#FFE4F1;color:#FF2B85;">In Geofence</span>' +
      '</div>'
    );
    zonesLayerGroup.addLayer(dynamicGeofence);

    // 2. Official Operational Delivery Zones (Hyderabad Delivery Hubs)
    const operationalZones = [
      {
        id: 'begumpet',
        name: 'Begumpet Zone',
        status: 'Active Duty',
        demand: 'High Demand · 1.2x Boost',
        color: '#FF2B85',
        center: [17.4410, 78.4590],
        polygon: [
          [17.4520, 78.4500],
          [17.4530, 78.4690],
          [17.4440, 78.4740],
          [17.4300, 78.4690],
          [17.4290, 78.4530],
          [17.4390, 78.4470]
        ]
      },
      {
        id: 'ameerpet',
        name: 'Ameerpet Hub',
        status: 'Operational',
        demand: 'Standard Demand',
        color: '#8B5CF6',
        center: [17.4375, 78.4410],
        polygon: [
          [17.4450, 78.4330],
          [17.4460, 78.4490],
          [17.4320, 78.4480],
          [17.4310, 78.4350],
          [17.4380, 78.4300]
        ]
      },
      {
        id: 'somajiguda',
        name: 'Somajiguda Zone',
        status: 'Surge Zone',
        demand: 'High Volume · 1.4x Boost',
        color: '#0284C7',
        center: [17.4245, 78.4570],
        polygon: [
          [17.4300, 78.4520],
          [17.4290, 78.4690],
          [17.4180, 78.4650],
          [17.4170, 78.4500],
          [17.4240, 78.4470]
        ]
      },
      {
        id: 'banjara',
        name: 'Banjara Hills',
        status: 'Priority Hub',
        demand: 'Premium Orders',
        color: '#F59E0B',
        center: [17.4255, 78.4380],
        polygon: [
          [17.4320, 78.4350],
          [17.4310, 78.4480],
          [17.4190, 78.4450],
          [17.4180, 78.4320],
          [17.4250, 78.4290]
        ]
      }
    ];

    operationalZones.forEach(function(zone) {
      const poly = L.polygon(zone.polygon, {
        color: zone.color,
        weight: 2,
        dashArray: '6, 6',
        fillColor: zone.color,
        fillOpacity: 0.09
      });

      const popupHtml = '<div class="zone-popup-card">' +
        '<div class="zone-popup-title">' + zone.name + '</div>' +
        '<div class="zone-popup-desc">Macra Delivery Perimeter · ' + zone.demand + '</div>' +
        '<span class="zone-popup-chip" style="background:' + zone.color + '22;color:' + zone.color + ';">' + zone.status + '</span>' +
        '</div>';
      poly.bindPopup(popupHtml);

      const labelHtml = '<div class="zone-pill">' +
        '<span class="zone-pill-dot" style="background:' + zone.color + ';"></span>' +
        '<span class="zone-pill-name">' + zone.name + '</span>' +
        '<span class="zone-pill-tag" style="background:' + zone.color + '33;color:' + zone.color + ';">' + zone.status + '</span>' +
        '</div>';

      const labelIcon = L.divIcon({
        className: 'zone-badge-marker',
        html: labelHtml,
        iconSize: [120, 24],
        iconAnchor: [60, 12]
      });

      const labelMarker = L.marker(zone.center, { icon: labelIcon, interactive: true });
      labelMarker.bindPopup(popupHtml);

      zonesLayerGroup.addLayer(poly);
      zonesLayerGroup.addLayer(labelMarker);
    });

    zonesLayerGroup.addTo(map);

    window.toggleZones = function(visible) {
      if (visible) {
        if (!map.hasLayer(zonesLayerGroup)) map.addLayer(zonesLayerGroup);
      } else {
        if (map.hasLayer(zonesLayerGroup)) map.removeLayer(zonesLayerGroup);
      }
    };

    window.updateRiderPosition = function(newLat, newLng, isFirstLock) {
      if (!newLat || !newLng) return;
      riderMarker.setLatLng([newLat, newLng]);
      if (dynamicGeofence) {
        dynamicGeofence.setLatLng([newLat, newLng]);
      }
      if (isFirstLock && map) {
        map.panTo([newLat, newLng], { animate: true });
      }
    };

    window.recenterMap = function() {
      const pos = riderMarker.getLatLng();
      map.flyTo(pos, 16, { animate: true, duration: 0.8 });
    };

    window.switchLayer = function(type) {
      if (type === 'satellite') {
        if (map.hasLayer(googleRoadmapLayer)) map.removeLayer(googleRoadmapLayer);
        if (!map.hasLayer(googleSatelliteLayer)) map.addLayer(googleSatelliteLayer);
      } else {
        if (map.hasLayer(googleSatelliteLayer)) map.removeLayer(googleSatelliteLayer);
        if (!map.hasLayer(googleRoadmapLayer)) map.addLayer(googleRoadmapLayer);
      }
    };

    function handleIncomingMapMessage(raw) {
      if (!raw) return;
      var data = raw;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (e) {}
      }
      if (!data) return;
      if (data.type === 'UPDATE_COORDS') {
        window.updateRiderPosition(data.latitude, data.longitude, data.isFirstLock);
      } else if (data.type === 'RECENTER') {
        window.recenterMap();
      } else if (data.type === 'SWITCH_LAYER') {
        window.switchLayer(data.mapType);
      } else if (data.type === 'TOGGLE_ZONES') {
        window.toggleZones(data.visible);
      }
    }
    window.addEventListener('message', function(event) {
      handleIncomingMapMessage(event.data);
    });
    document.addEventListener('message', function(event) {
      handleIncomingMapMessage(event.data);
    });
    setTimeout(function() { if (map) map.invalidateSize(); }, 300);
    setTimeout(function() { if (map) map.invalidateSize(); }, 1000);
  </script>
</body>
</html>`;
  }, [
    targetCoords?.latitude,
    targetCoords?.longitude,
    destination,
  ]);

  const displayDistrict = (suburb || district || city || 'LIVE GPS').toUpperCase();
  const resolvedSheetTitle = suburb || locationSheetTitle;
  const resolvedSheetSubtitle = address || locationSheetSubtitle;

  return (
    <View style={[styles.mapContainer, { height }, isMini && styles.miniMapContainer, style]}>
      {/* ── GOOGLE MAPS LIVE INTERACTIVE EMBED ──────────────────────────────── */}
      {Platform.OS === 'web' ? (
        <View style={styles.webMapFrame}>
          <iframe
            ref={iframeRef}
            srcDoc={interactiveMapHtml}
            onLoad={sendCurrentCoords}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              border: 0,
              pointerEvents: 'auto',
              touchAction: 'pan-x pan-y pinch-zoom',
            }}
            title="Google Maps Navigation"
          />
        </View>
      ) : WebView ? (
        <View style={styles.webMapFrame}>
          <WebView
            ref={webviewRef}
            originWhitelist={['*']}
            source={{ html: interactiveMapHtml }}
            style={styles.webView}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={false}
            scalesPageToFit={true}
            mixedContentMode="always"
            allowsInlineMediaPlayback={true}
            nestedScrollEnabled={true}
            scrollEnabled={true}
            onLoadEnd={sendCurrentCoords}
          />
        </View>
      ) : (
        /* Fallback for non-web native platforms */
        <View style={styles.nativeFallback}>
          <Pressable onPress={handleOpenGoogleMaps} style={styles.nativeFallbackBtn}>
            <Text style={styles.nativeFallbackText}>Open in Google Maps ↗</Text>
          </Pressable>
        </View>
      )}

      {/* ── TOP MAP HEADER (Live GPS Status & Telemetry - only when not mini to avoid duplicate) ── */}
      {!isMini && (
        <View style={styles.topMapHeader} pointerEvents="box-none">
          <View style={styles.districtBadge}>
            <Text style={styles.districtText}>{displayDistrict}</Text>
          </View>

          <View style={styles.zoneActiveBadge}>
            <Text style={styles.zoneActiveBadgeText}>⬡ {displayDistrict} ZONE</Text>
          </View>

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
              {syncTelemetry?.statusLabel || (isLive ? `GPS ±${accuracy || 5}m` : 'GPS ACTIVE')}
            </Text>
          </View>
        </View>
      )}

      {/* ── TOP RIGHT: Recenter, Zones and Maximize Controls ─────────────── */}
      <View style={styles.headerRightActions} pointerEvents="box-none">
        {showZonesFab && (
          <Pressable
            onPress={handleToggleZones}
            hitSlop={8}
            style={({ pressed }) => [
              styles.recenterFab,
              showZones && styles.zoneFabActive,
              pressed && styles.recenterFabPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Toggle delivery zones">
            <Text style={[styles.zoneFabIcon, showZones && styles.zoneFabIconActive]}>⬡</Text>
          </Pressable>
        )}

        {showMaximizeFab && (
          <Pressable
            onPress={handleToggleMaximize}
            hitSlop={8}
            style={({ pressed }) => [styles.maximizeFab, pressed && styles.maximizeFabPressed]}
            accessibilityRole="button"
            accessibilityLabel="Maximize map view to full screen">
            <Text style={styles.maximizeIcon}>⛶</Text>
          </Pressable>
        )}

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
      </View>

      {/* ── BOTTOM BAR (Distance, ETA & Google Maps Action) ──────────────────── */}
      {!isMini && !showBottomLocationSheet && (
        <View style={styles.bottomBarContainer} pointerEvents="box-none">
          <View style={styles.bottomRouteChip}>
            <Text style={styles.routeChipText}>
              {liveDistance !== null ? `${liveDistance} km` : `${defaultDistance} km`} •{' '}
              {liveEta !== null ? `${liveEta} min` : `${defaultEta} min`}
            </Text>
          </View>

          {showExternalLink && (
            <Pressable
              onPress={handleOpenGoogleMaps}
              hitSlop={8}
              style={({ pressed }) => [styles.navButton, pressed && styles.navButtonPressed]}
              accessibilityRole="link"
              accessibilityLabel="Open turn-by-turn directions on Google Maps">
              <Text style={styles.navButtonText}>Google Maps ↗</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* ── OPTIONAL BOTTOM LOCATION SHEET ─ */}
      {showBottomLocationSheet && (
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
      )}

      {/* ── FULL SCREEN MAXIMIZED MAP MODAL ─────────────────────────────────── */}
      <Modal
        visible={isMaximized}
        animationType="slide"
        transparent={false}
        onRequestClose={handleCloseModal}>
        <View style={styles.modalRoot}>
          {/* Full-bleed Google Maps interactive 60fps pan/drag/zoom map */}
          {Platform.OS === 'web' ? (
            <View style={styles.modalMapFrame} pointerEvents="auto">
              <iframe
                ref={iframeModalRef}
                srcDoc={interactiveMapHtml}
                onLoad={sendCurrentCoords}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  border: 0,
                  pointerEvents: 'auto',
                  touchAction: 'pan-x pan-y pinch-zoom',
                }}
                title="Google Maps Live Navigation"
              />
            </View>
          ) : WebView ? (
            <View style={styles.modalMapFrame} pointerEvents="auto">
              <WebView
                ref={webviewModalRef}
                originWhitelist={['*']}
                source={{ html: interactiveMapHtml }}
                style={styles.webView}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                startInLoadingState={false}
                scalesPageToFit={true}
                mixedContentMode="always"
                allowsInlineMediaPlayback={true}
                nestedScrollEnabled={true}
                scrollEnabled={true}
                onLoadEnd={sendCurrentCoords}
              />
            </View>
          ) : (
            <View style={styles.modalNativeFallback}>
              <Pressable onPress={handleOpenGoogleMaps} style={styles.nativeFallbackBtn}>
                <Text style={styles.nativeFallbackText}>Open in Google Maps App ↗</Text>
              </Pressable>
            </View>
          )}

          {/* Top Floating Control Bar (Compact Mobile-Optimized) */}
          <View style={styles.modalTopHeader} pointerEvents="box-none">
            <View style={styles.modalTopLeftGroup} pointerEvents="auto">
              <Pressable
                onPress={handleCloseModal}
                hitSlop={10}
                style={({ pressed }) => [styles.modalCloseBtn, pressed && styles.modalCloseBtnPressed]}
                accessibilityRole="button"
                accessibilityLabel="Close full screen map">
                <Text style={styles.modalCloseIcon}>✕</Text>
                <Text style={styles.modalCloseText}>Close</Text>
              </Pressable>

              <View style={styles.modalHeaderTitlePill}>
                <View style={styles.liveDot} />
                <Text style={styles.modalHeaderTitleText}>GOOGLE MAPS</Text>
                <Text style={styles.modalGpsText}>±{accuracy || 5}m</Text>
              </View>
            </View>

            <View style={styles.modalTopRightGroup} pointerEvents="auto">
              <Pressable
                onPress={handleToggleZones}
                hitSlop={8}
                style={[styles.modalMapTypeBtn, showZones && styles.modalZoneActiveBtn]}
                accessibilityRole="button"
                accessibilityLabel="Toggle delivery zones">
                <Text style={[styles.modalMapTypeText, showZones && styles.modalZoneActiveText]}>
                  {showZones ? '⬡ Zones: ON' : '⬡ Zones: OFF'}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleToggleMapType}
                hitSlop={8}
                style={styles.modalMapTypeBtn}
                accessibilityRole="button"
                accessibilityLabel="Switch map view">
                <Text style={styles.modalMapTypeText}>
                  {currentMapType === 'satellite' ? '🗺️ Map' : '🛰️ Satellite'}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleRecenter}
                hitSlop={8}
                style={[styles.recenterFab, recenterPulse && styles.recenterFabPulsing]}
                accessibilityRole="button"
                accessibilityLabel="Recenter map">
                <Text style={styles.recenterIcon}>⌖</Text>
              </Pressable>
            </View>
          </View>

          {/* Bottom Floating Navigation Sheet */}
          <View style={styles.modalBottomContainer} pointerEvents="box-none">
            <View style={styles.modalBottomCard}>
              {/* Route Summary */}
              <View style={styles.modalRouteRows}>
                <View style={styles.modalPointRow}>
                  <View style={styles.pointIndicatorOrigin}>
                    <View style={styles.pointDotOrigin} />
                  </View>
                  <View style={styles.modalPointCol}>
                    <Text style={styles.modalPointLabel}>CURRENT LOCATION</Text>
                    <Text style={styles.modalPointValue} numberOfLines={1}>
                      {resolvedCurrentLocationName}
                    </Text>
                  </View>
                </View>

                <View style={[styles.modalPointRow, { marginTop: 6 }]}>
                  <View style={styles.pointIndicatorDest}>
                    <View style={styles.pointDotDest} />
                  </View>
                  <View style={styles.modalPointCol}>
                    <Text style={styles.modalPointLabel}>DESTINATION</Text>
                    <Text style={styles.modalPointValue} numberOfLines={1}>
                      {destination} {destinationAddress ? `· ${destinationAddress}` : ''}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Bottom Metrics and Big Pink Google Maps Action */}
              <View style={styles.modalFooterRow}>
                <View style={styles.modalMetricsBox}>
                  <Text style={styles.modalMetricsDistance}>
                    {liveDistance !== null ? `${liveDistance} km` : `${defaultDistance} km`}
                  </Text>
                  <Text style={styles.modalMetricsEta}>
                    · {liveEta !== null ? `${liveEta} min ETA` : `${defaultEta} min ETA`}
                  </Text>
                </View>

                <Pressable
                  onPress={handleOpenGoogleMaps}
                  hitSlop={8}
                  style={({ pressed }) => [styles.modalActionBtn, pressed && styles.modalActionBtnPressed]}
                  accessibilityRole="link"
                  accessibilityLabel="Open in Google Maps">
                  <Text style={styles.modalActionBtnText}>Google Maps ↗</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    width: '100%',
    backgroundColor: '#E7ECF0',
    borderRadius: Radius.lg,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#DFD8C8',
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
  webView: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#0F172A',
  },
  nativeFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  nativeFallbackBtn: {
    backgroundColor: Palette.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  nativeFallbackText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },

  /* ── TOP MAP HEADER ────────────────────────────────────────────────────── */
  topMapHeader: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    zIndex: 12,
  },
  districtBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    boxShadow: '0 2px 5px rgba(0, 0, 0, 0.22)',
  },
  districtText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  telemetryStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    boxShadow: '0 2px 5px rgba(0, 0, 0, 0.1)',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  liveDotSearching: {
    backgroundColor: '#F59E0B',
  },
  liveDotTraffic: {
    backgroundColor: '#6366F1',
  },
  liveDotMoving: {
    backgroundColor: '#EC4899',
  },
  telemetryStatusText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: 0.3,
  },
  zoneActiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255, 43, 133, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 43, 133, 0.3)',
  },
  zoneActiveBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FF2B85',
    letterSpacing: 0.4,
  },

  /* ── TOP RIGHT CONTROLS ────────────────────────────────────────────────── */
  headerRightActions: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 12,
  },
  zoneFabActive: {
    backgroundColor: '#FFE4F1',
    borderColor: '#FF2B85',
  },
  zoneFabIcon: {
    fontSize: 14,
    fontWeight: '800',
    color: '#475569',
  },
  zoneFabIconActive: {
    color: '#FF2B85',
  },
  maximizeFab: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    boxShadow: '0 2px 5px rgba(0, 0, 0, 0.15)',
  },
  maximizeFabPressed: {
    backgroundColor: '#F1F5F9',
    transform: [{ scale: 0.94 }],
  },
  maximizeIcon: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  recenterFab: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    boxShadow: '0 2px 5px rgba(0, 0, 0, 0.15)',
  },
  recenterFabPressed: {
    backgroundColor: '#F1F5F9',
    transform: [{ scale: 0.94 }],
  },
  recenterFabPulsing: {
    borderColor: Palette.primary,
  },
  recenterIcon: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },

  /* ── BOTTOM BAR ────────────────────────────────────────────────────────── */
  bottomBarContainer: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 12,
  },
  bottomRouteChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
    boxShadow: '0 2px 5px rgba(0, 0, 0, 0.2)',
  },
  routeChipText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
  },
  navButton: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    backgroundColor: Palette.primary,
    boxShadow: '0 2px 8px rgba(255, 43, 133, 0.38)',
  },
  navButtonPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.96 }],
  },
  navButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
  },

  /* ── BOTTOM LOCATION SHEET ─────────────────────────────────────────────── */
  bottomLocationSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 10,
    zIndex: 15,
  },
  sheetInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  sheetPinBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
    marginTop: 2,
  },
  confirmBtn: {
    backgroundColor: '#FF2B85',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnPressed: {
    opacity: 0.9,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  /* ── MAXIMIZED FULL SCREEN MODAL ───────────────────────────────────────── */
  modalRoot: {
    flex: 1,
    backgroundColor: '#0F172A',
    position: Platform.OS === 'web' ? 'fixed' : 'relative',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    zIndex: 9999,
  },
  modalMapFrame: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  modalNativeFallback: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalTopHeader: {
    position: Platform.OS === 'web' ? 'fixed' : 'absolute',
    top: Platform.OS === 'ios' ? 48 : 16,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10001,
    gap: 8,
    userSelect: 'none',
  },
  modalTopLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalCloseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
  },
  modalCloseBtnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  modalCloseIcon: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  modalCloseText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  modalHeaderTitlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
  },
  modalHeaderTitleText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.4,
  },
  modalGpsText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#0F766E',
  },
  modalTopRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalMapTypeBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    boxShadow: '0 2px 5px rgba(0, 0, 0, 0.15)',
  },
  modalZoneActiveBtn: {
    backgroundColor: '#FFE4F1',
    borderColor: '#FF2B85',
  },
  modalMapTypeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalZoneActiveText: {
    color: '#FF2B85',
  },
  modalBottomContainer: {
    position: Platform.OS === 'web' ? 'fixed' : 'absolute',
    bottom: Platform.OS === 'ios' ? 36 : 18,
    left: 14,
    right: 14,
    zIndex: 10001,
    userSelect: 'none',
  },
  modalBottomCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.xl,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.22)',
    gap: 10,
    userSelect: 'none',
    touchAction: 'manipulation',
  },
  modalRouteRows: {
    gap: 6,
  },
  modalPointRow: {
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
  modalPointCol: {
    flex: 1,
  },
  modalPointLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  modalPointValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 0.5,
  },
  modalFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalMetricsBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalMetricsDistance: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FF2B85',
  },
  modalMetricsEta: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  modalActionBtn: {
    backgroundColor: '#FF2B85',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    boxShadow: '0 2px 8px rgba(255, 43, 133, 0.38)',
  },
  modalActionBtnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  modalActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
