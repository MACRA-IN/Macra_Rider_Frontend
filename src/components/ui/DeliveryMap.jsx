import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette, ZoneColors } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Shadows } from '@/constants/shadows';
import { toPoint } from '@/services/routeService';
import { formatRadius } from '@/services/zoneService';
import { Icon } from './Icon';

let WebView = null;
if (Platform.OS !== 'web') {
  try {
    WebView = require('react-native-webview').WebView;
  } catch {
    WebView = null;
  }
}

/**
 * Live delivery map (Leaflet in an iframe / WebView).
 *
 * The page is built once per mount and then updated by messages, so GPS ticks move the rider marker without
 * reloading the map. It draws, from real data only:
 *   - the rider (blue), the kitchen (pink) and an optional customer stop (dark pin);
 *   - the kitchen's admin-set delivery area as geographic circles, one per 1 km zone, each in its own colour
 *     (inner rings dashed, the outer limit solid) with "1 km", "2 km", "2.5 km" labels;
 *   - the road route returned by Google Routes, in blue (dashed amber when it is an older, last-known route).
 * With no kitchen and no GPS there is nothing real to show, so it renders a placeholder instead of a map.
 */
export function DeliveryMap({
  rider,
  kitchen,
  customer,
  coverage,
  route,
  height = 220,
  statusLabel,
  statusTone = 'neutral',
  fitTo = 'route', // 'route' (rider + destination) | 'coverage' (whole delivery area)
  expandable = true,
  title = 'Map',
  style,
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      {!expanded ? (
        <MapSurface
          rider={rider}
          kitchen={kitchen}
          customer={customer}
          coverage={coverage}
          route={route}
          height={height}
          statusLabel={statusLabel}
          statusTone={statusTone}
          fitTo={fitTo}
          onExpand={expandable ? () => setExpanded(true) : null}
          style={style}
          title={title}
        />
      ) : (
        <View style={[{ height, borderRadius: 16, backgroundColor: Palette.surface || '#F3F4F6' }, style]} />
      )}
      {expandable ? (
        <Modal visible={expanded} animationType="slide" onRequestClose={() => setExpanded(false)}>
          <SafeAreaView style={styles.modalRoot} edges={['top', 'bottom']}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} accessibilityRole="header">
                {title}
              </Text>
              <Pressable
                onPress={() => setExpanded(false)}
                accessibilityRole="button"
                accessibilityLabel="Close map"
                hitSlop={6}
                style={({ pressed }) => [styles.closeBtn, pressed && { backgroundColor: Palette.surface }]}>
                <Icon name="x" size={20} color={Palette.ink} />
              </Pressable>
            </View>
            {expanded ? (
              <MapSurface
                rider={rider}
                kitchen={kitchen}
                customer={customer}
                coverage={coverage}
                route={route}
                height="100%"
                statusLabel={statusLabel}
                statusTone={statusTone}
                fitTo={fitTo}
                onExpand={null}
                fullBleed
                title={title}
              />
            ) : null}
          </SafeAreaView>
        </Modal>
      ) : null}
    </>
  );
}

function MapSurface({ rider, kitchen, customer, coverage, route, height, statusLabel, statusTone, fitTo, onExpand, fullBleed, style, title }) {
  const frameRef = useRef(null);
  const loaded = useRef(false);
  const riderPt = toPoint(rider);
  const kitchenPt = toPoint(kitchen?.coordinates);
  const customerPt = toPoint(customer?.coordinates);
  // The page is built once, centred on the first point we learn; later changes arrive as messages.
  const firstPoint = kitchenPt || riderPt || customerPt;
  const [initial, setInitial] = useState(() => firstPoint);
  useEffect(() => {
    if (!initial && firstPoint) {
      setInitial(firstPoint);
    }
  }, [initial, firstPoint]);

  // Everything the page needs, as plain data. Sent whenever it changes; the page diffs it.
  const state = useMemo(
    () => ({
      rider: riderPt,
      kitchen: kitchenPt ? { ...kitchenPt, name: kitchen?.name || 'Kitchen' } : null,
      customer: customerPt ? { ...customerPt, name: customer?.label || 'Customer' } : null,
      coverage: coverage
        ? {
            center: coverage.center,
            radiusMeters: coverage.radiusMeters,
            version: coverage.version,
            rings: (coverage.zones || []).map((z) => ({
              zone: z.zone,
              outer: z.outerMeters,
              label: formatRadius(z.outerMeters),
            })),
          }
        : null,
      route: route?.coordinates?.length > 1 ? { points: route.coordinates.map((p) => [p.latitude, p.longitude]), stale: route.status === 'STALE' } : null,
      fitTo,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      riderPt?.latitude,
      riderPt?.longitude,
      kitchenPt?.latitude,
      kitchenPt?.longitude,
      kitchen?.name,
      customerPt?.latitude,
      customerPt?.longitude,
      customer?.label,
      coverage?.version,
      coverage?.radiusMeters,
      coverage?.center?.latitude,
      route?.coordinates,
      route?.status,
      fitTo,
    ]
  );

  const post = useCallback((msg) => {
    try {
      if (Platform.OS === 'web') frameRef.current?.contentWindow?.postMessage(msg, '*');
      else frameRef.current?.postMessage(JSON.stringify(msg));
    } catch {
      // The frame is not ready yet; the full state is sent again on load.
    }
  }, []);

  useEffect(() => {
    if (loaded.current) post({ type: 'STATE', state });
  }, [state, post]);

  const onLoad = () => {
    loaded.current = true;
    post({ type: 'STATE', state });
  };

  const html = useMemo(() => (initial ? buildMapHtml(initial) : null), [initial]);

  const boxStyle = [styles.box, fullBleed ? styles.fullBleed : null, { height }, style];

  if (!html) {
    return (
      <View style={[...boxStyle, styles.placeholder]} accessibilityLabel={`${title}: waiting for location`}>
        <Icon name="map" size={24} color={Palette.faint} />
        <Text style={styles.placeholderText}>Map appears once your location is available.</Text>
      </View>
    );
  }

  return (
    <View style={boxStyle}>
      {Platform.OS === 'web' ? (
        <iframe
          ref={frameRef}
          srcDoc={html}
          onLoad={onLoad}
          title={title}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
        />
      ) : WebView ? (
        <WebView
          ref={frameRef}
          originWhitelist={['*']}
          source={{ html }}
          style={StyleSheet.absoluteFill}
          javaScriptEnabled
          domStorageEnabled
          onLoadEnd={onLoad}
          nestedScrollEnabled
          setSupportMultipleWindows={false}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.placeholder]}>
          <Text style={styles.placeholderText}>Map is not available on this device.</Text>
        </View>
      )}

      {statusLabel ? (
        <View style={styles.statusChip} pointerEvents="none">
          <View
            style={[
              styles.statusDot,
              { backgroundColor: statusTone === 'success' ? Palette.success : statusTone === 'warning' ? Palette.warning : statusTone === 'error' ? Palette.redError : Palette.faint },
            ]}
          />
          <Text style={styles.statusText} numberOfLines={1}>
            {statusLabel}
          </Text>
        </View>
      ) : null}

      <View style={styles.controls} pointerEvents="box-none">
        {onExpand ? (
          <MapButton icon="maximize" label="Expand map" onPress={onExpand} />
        ) : null}
        <MapButton icon="locate" label="Recenter map" onPress={() => post({ type: 'RECENTER' })} />
      </View>
    </View>
  );
}

function MapButton({ icon, label, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [styles.mapBtn, pressed && { backgroundColor: Palette.surface }]}>
      <Icon name={icon} size={18} color={Palette.ink} />
    </Pressable>
  );
}

function buildMapHtml(center) {
  const colors = JSON.stringify(ZoneColors);
  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #EEF0F3; font-family: Inter, -apple-system, Segoe UI, Roboto, sans-serif; }
  .leaflet-control-attribution { font-size: 9px; }
  .leaflet-control-zoom { display: none; }
  .rider { width: 18px; height: 18px; border-radius: 50%; background: #2563EB; border: 3px solid #fff; box-shadow: 0 0 0 6px rgba(37,99,235,.18), 0 1px 3px rgba(0,0,0,.3); box-sizing: border-box; }
  .kitchen { width: 32px; height: 32px; border-radius: 50%; background: #E60064; border: 3px solid #fff; box-shadow: 0 1px 4px rgba(0,0,0,.3); display: flex; align-items: center; justify-content: center; box-sizing: border-box; }
  .ring-label { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; background: #fff; border: 1.5px solid; border-radius: 999px; padding: 1px 7px; font-size: 11px; font-weight: 600; color: #18181B; box-shadow: 0 1px 2px rgba(0,0,0,.12); transform: translate(-50%, -50%); }
  .ring-label i { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
  @media (prefers-reduced-motion: reduce) { .leaflet-fade-anim .leaflet-tile, .leaflet-zoom-anim .leaflet-zoom-animated { transition: none !important; } }
</style>
</head><body><div id="map"></div>
<script>
  var ZONE_COLORS = ${colors};
  var map = L.map('map', { center: [${center.latitude}, ${center.longitude}], zoom: 14, zoomControl: false, attributionControl: true });
  L.tileLayer('https://{s}.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}', { maxZoom: 20, subdomains: ['mt0','mt1','mt2','mt3'], attribution: 'Map data &copy; Google' }).addTo(map);
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var riderM = null, kitchenM = null, customerM = null, routeL = null, rings = L.layerGroup().addTo(map);
  var current = { coverageKey: null, routeKey: null, destKey: null };
  var lastState = null, didFit = false;

  var kitchenIcon = L.divIcon({ className: '', iconSize: [32, 32], iconAnchor: [16, 16],
    html: '<div class="kitchen"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M2 7h20"/></svg></div>' });
  var riderIcon = L.divIcon({ className: '', iconSize: [18, 18], iconAnchor: [9, 9], html: '<div class="rider"></div>' });
  var customerIcon = L.divIcon({ className: '', iconSize: [26, 36], iconAnchor: [13, 34],
    html: '<svg width="26" height="36" viewBox="0 0 26 36"><path d="M13 0C5.8 0 0 5.8 0 13c0 9.8 13 23 13 23s13-13.2 13-23C26 5.8 20.2 0 13 0z" fill="#18181B"/><circle cx="13" cy="13" r="5" fill="#fff"/></svg>' });

  function moveMarker(marker, lat, lng) {
    if (reduceMotion) { marker.setLatLng([lat, lng]); return; }
    var from = marker.getLatLng(), t0 = performance.now();
    function step(now) {
      var t = Math.min(1, (now - t0) / 500), e = 1 - Math.pow(1 - t, 3);
      marker.setLatLng([from.lat + (lat - from.lat) * e, from.lng + (lng - from.lng) * e]);
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function upsert(marker, point, icon, z, title) {
    if (!point) { if (marker) map.removeLayer(marker); return null; }
    if (!marker) return L.marker([point.latitude, point.longitude], { icon: icon, zIndexOffset: z, keyboard: false, title: title || '' }).addTo(map);
    moveMarker(marker, point.latitude, point.longitude);
    return marker;
  }

  function drawCoverage(c) {
    var key = c ? [c.center.latitude, c.center.longitude, c.radiusMeters, c.version].join('|') : null;
    if (key === current.coverageKey) return;
    current.coverageKey = key;
    rings.clearLayers();
    if (!c) return;
    var center = [c.center.latitude, c.center.longitude];
    var n = c.rings.length;
    // Outer first so inner rings and labels sit on top.
    for (var i = n - 1; i >= 0; i--) {
      var r = c.rings[i], color = ZONE_COLORS[(r.zone - 1) % ZONE_COLORS.length], outer = i === n - 1;
      L.circle(center, { radius: r.outer, color: color, weight: outer ? 2.5 : 1.5, opacity: 0.9, dashArray: outer ? null : '5 6', fillColor: color, fillOpacity: 0.04, interactive: false }).addTo(rings);
      var labelLat = c.center.latitude + r.outer / 111320;
      L.marker([labelLat, c.center.longitude], { interactive: false, keyboard: false,
        icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<span class="ring-label" style="border-color:' + color + '"><i style="background:' + color + '"></i>' + r.label + '</span>' }) }).addTo(rings);
    }
  }

  function drawRoute(r) {
    var key = r ? r.points.length + ':' + r.points[0].join(',') + ':' + r.points[r.points.length - 1].join(',') + ':' + r.stale : null;
    if (key === current.routeKey) return;
    current.routeKey = key;
    if (routeL) { map.removeLayer(routeL); routeL = null; }
    if (!r) return;
    routeL = L.polyline(r.points, { color: r.stale ? '#B45309' : '#2563EB', weight: 5, opacity: 0.9, dashArray: r.stale ? '8 8' : null, lineJoin: 'round', lineCap: 'round', interactive: false }).addTo(map);
  }

  function fit(s) {
    var pts = [];
    if (s.fitTo === 'coverage' && s.coverage) {
      var c = s.coverage, d = c.radiusMeters / 111320, dl = d / Math.cos(c.center.latitude * Math.PI / 180);
      pts.push([c.center.latitude - d, c.center.longitude - dl], [c.center.latitude + d, c.center.longitude + dl]);
      if (s.rider) pts.push([s.rider.latitude, s.rider.longitude]);
    } else {
      if (s.route) pts = pts.concat(s.route.points);
      if (s.rider) pts.push([s.rider.latitude, s.rider.longitude]);
      var dest = s.customer || s.kitchen;
      if (dest) pts.push([dest.latitude, dest.longitude]);
    }
    if (pts.length === 1) map.setView(pts[0], 15, { animate: !reduceMotion });
    else if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 16, animate: !reduceMotion });
  }

  function apply(s) {
    lastState = s;
    kitchenM = upsert(kitchenM, s.kitchen, kitchenIcon, 800, s.kitchen && s.kitchen.name);
    customerM = upsert(customerM, s.customer, customerIcon, 900, s.customer && s.customer.name);
    riderM = upsert(riderM, s.rider, riderIcon, 1000, 'You');
    drawCoverage(s.coverage);
    drawRoute(s.route);
    var dest = s.customer || s.kitchen;
    var destKey = dest ? dest.latitude.toFixed(5) + ',' + dest.longitude.toFixed(5) + ':' + s.fitTo : null;
    // Fit once when there is something to frame, again when the destination changes or a route first arrives.
    if (!didFit || destKey !== current.destKey || (s.route && !current.hadRoute)) {
      if (s.rider || dest || s.coverage) { fit(s); didFit = true; }
      current.destKey = destKey;
      current.hadRoute = Boolean(s.route);
    }
  }

  function onMessage(raw) {
    var msg = raw;
    if (typeof msg === 'string') { try { msg = JSON.parse(msg); } catch (e) { return; } }
    if (!msg || !msg.type) return;
    if (msg.type === 'STATE') apply(msg.state);
    else if (msg.type === 'RECENTER' && lastState) fit(lastState);
  }
  window.addEventListener('message', function (e) { onMessage(e.data); });
  document.addEventListener('message', function (e) { onMessage(e.data); });
  setTimeout(function () { map.invalidateSize(); }, 250);
</script></body></html>`;
}

const styles = StyleSheet.create({
  box: {
    width: '100%',
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: '#EEF0F3',
    borderWidth: 1,
    borderColor: Palette.line,
    position: 'relative',
  },
  fullBleed: { borderRadius: 0, borderWidth: 0, flex: 1 },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16, backgroundColor: Palette.surface },
  placeholderText: { fontSize: 13, color: Palette.muted, textAlign: 'center' },
  statusChip: {
    position: 'absolute',
    top: 10,
    left: 10,
    maxWidth: '70%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.white,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    ...Shadows.elevated,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: '500', color: Palette.ink },
  controls: { position: 'absolute', right: 10, bottom: 10, gap: 8 },
  mapBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.elevated,
  },
  modalRoot: { flex: 1, backgroundColor: Palette.white },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Palette.divider,
  },
  modalTitle: { fontSize: 17, fontWeight: '600', color: Palette.ink },
  closeBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
