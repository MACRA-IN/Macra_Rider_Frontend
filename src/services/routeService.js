import { useEffect, useRef, useState } from 'react';
import { ApiClient } from './apiClient';
import { calculateDistanceKm } from './locationService';

const routeMemoryCache = new Map();
const ROUTE_TTL_MS = 35_000;
const MIN_MOVEMENT_KM = 0.12; // ~120 meters movement threshold before re-requesting route
const DEVIATION_THRESHOLD_KM = 0.16; // ~160 meters off-route triggers recalculation

export function decodePolyline(encoded) {
  if (!encoded || typeof encoded !== 'string') return [];
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      if (index >= encoded.length) break;
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}

function isDeviated(origin, coordinates) {
  if (!origin || !Array.isArray(coordinates) || coordinates.length < 2) return false;
  let minKm = Infinity;
  for (let i = 0; i < coordinates.length; i += Math.max(1, Math.floor(coordinates.length / 40))) {
    const pt = coordinates[i];
    const d = calculateDistanceKm(origin.latitude, origin.longitude, pt.latitude, pt.longitude);
    if (d != null && d < minKm) minKm = d;
  }
  return Number.isFinite(minKm) && minKm > DEVIATION_THRESHOLD_KM;
}

export async function fetchRoadRoute(origin, destination) {
  const oLat = Number(origin?.latitude);
  const oLng = Number(origin?.longitude);
  const dLat = Number(destination?.latitude);
  const dLng = Number(destination?.longitude);
  if (
    !Number.isFinite(oLat) ||
    !Number.isFinite(oLng) ||
    !Number.isFinite(dLat) ||
    !Number.isFinite(dLng)
  ) {
    return { status: 'UNAVAILABLE', coordinates: [], distanceKm: null, etaMinutes: null };
  }

  const key = `${oLat.toFixed(3)},${oLng.toFixed(3)}->${dLat.toFixed(3)},${dLng.toFixed(3)}`;
  const cached = routeMemoryCache.get(key);
  if (cached && cached.expiresAt > Date.now() && !isDeviated(origin, cached.value.coordinates)) {
    return cached.value;
  }

  const res = await ApiClient.get('/maps/route', {
    origin: `${oLat},${oLng}`,
    destination: `${dLat},${dLng}`,
  });

  if (res.success && res.data?.data) {
    const payload = res.data.data;
    const coords =
      Array.isArray(payload.coordinates) && payload.coordinates.length > 1
        ? payload.coordinates
        : decodePolyline(payload.polyline);
    const value = {
      status: res.data.status === 'STALE' || payload.stale ? 'STALE' : 'OK',
      coordinates: coords,
      encodedPolyline: payload.polyline || '',
      distanceKm: payload.distance?.distanceKm != null ? Number(payload.distance.distanceKm) : null,
      etaMinutes: payload.duration?.etaMinutes != null ? Number(payload.duration.etaMinutes) : null,
      travelMode: payload.travelMode || 'TWO_WHEELER',
      calculatedAt: payload.calculatedAt || new Date().toISOString(),
    };
    routeMemoryCache.set(key, { value, expiresAt: Date.now() + ROUTE_TTL_MS });
    return value;
  }

  if (cached?.value) {
    return { ...cached.value, status: 'STALE' };
  }
  return { status: 'UNAVAILABLE', coordinates: [], distanceKm: null, etaMinutes: null };
}

/**
 * Throttled hook resolving actual Google Routes road polyline, distance, and ETA
 * via the authenticated Rider backend without exposing API keys or calling routing on every GPS tick.
 */
export function useRoadRoute(origin, destination) {
  const [routeState, setRouteState] = useState({
    status: 'IDLE', // 'IDLE' | 'LOADING' | 'OK' | 'STALE' | 'UNAVAILABLE'
    coordinates: [],
    distanceKm: null,
    etaMinutes: null,
    calculatedAt: null,
  });

  const lastFetchRef = useRef({ origin: null, dest: null, at: 0 });
  const latestValidRef = useRef(null);

  useEffect(() => {
    const oLat = Number(origin?.latitude);
    const oLng = Number(origin?.longitude);
    const dLat = Number(destination?.latitude);
    const dLng = Number(destination?.longitude);

    if (!Number.isFinite(oLat) || !Number.isFinite(oLng) || !Number.isFinite(dLat) || !Number.isFinite(dLng)) {
      return;
    }

    const now = Date.now();
    const prev = lastFetchRef.current;
    const movedKm = prev.origin
      ? calculateDistanceKm(prev.origin.latitude, prev.origin.longitude, oLat, oLng)
      : Infinity;
    const destChanged =
      !prev.dest ||
      Math.abs(prev.dest.latitude - dLat) > 0.0005 ||
      Math.abs(prev.dest.longitude - dLng) > 0.0005;
    const deviated = latestValidRef.current?.coordinates
      ? isDeviated({ latitude: oLat, longitude: oLng }, latestValidRef.current.coordinates)
      : false;

    const shouldFetch =
      destChanged ||
      deviated ||
      (movedKm != null && movedKm >= MIN_MOVEMENT_KM && now - prev.at >= 12_000) ||
      now - prev.at >= ROUTE_TTL_MS;

    if (!shouldFetch) return;

    let cancelled = false;
    lastFetchRef.current = {
      origin: { latitude: oLat, longitude: oLng },
      dest: { latitude: dLat, longitude: dLng },
      at: now,
    };

    if (!latestValidRef.current) {
      setRouteState((s) => (s.status === 'IDLE' ? { ...s, status: 'LOADING' } : s));
    }

    fetchRoadRoute({ latitude: oLat, longitude: oLng }, { latitude: dLat, longitude: dLng })
      .then((res) => {
        if (cancelled) return;
        if (res.status === 'OK' || res.status === 'STALE') {
          latestValidRef.current = res;
          setRouteState(res);
        } else if (latestValidRef.current) {
          setRouteState({ ...latestValidRef.current, status: 'STALE' });
        } else {
          setRouteState({
            status: 'UNAVAILABLE',
            coordinates: [],
            distanceKm: null,
            etaMinutes: null,
            calculatedAt: null,
          });
        }
      })
      .catch(() => {
        if (cancelled) return;
        if (latestValidRef.current) {
          setRouteState({ ...latestValidRef.current, status: 'STALE' });
        } else {
          setRouteState({
            status: 'UNAVAILABLE',
            coordinates: [],
            distanceKm: null,
            etaMinutes: null,
            calculatedAt: null,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [origin?.latitude, origin?.longitude, destination?.latitude, destination?.longitude]);

  return routeState;
}
