import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { ApiClient } from './apiClient';

/**
 * Road routes from Google Routes (computeRoutes) through the rider backend.
 *
 * One route response is the single source of truth for road distance, ETA and the line on the map. Routes are
 * not requested on every GPS tick: only when the destination changes, after the rider moves ROUTE_MOVE_METERS
 * (and at least ROUTE_MIN_INTERVAL_MS has passed), or every ROUTE_REFRESH_MS. Failures back off exponentially,
 * in-flight requests are cancelled when superseded, and nothing is requested while the app is in the background.
 */
export const ROUTE_REFRESH_MS = 60_000;
export const ROUTE_MIN_INTERVAL_MS = 30_000;
export const ROUTE_MOVE_METERS = 150;
const BACKOFF_BASE_MS = 15_000;
const BACKOFF_MAX_MS = 5 * 60_000;
const REQUEST_TIMEOUT_MS = 12_000;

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

/** Straight-line (Haversine) metres. For geography only: never shown as a road distance. */
export function straightLineMeters(a, b) {
  const p = toPoint(a);
  const q = toPoint(b);
  if (!p || !q) return null;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(q.latitude - p.latitude);
  const dLng = rad(q.longitude - p.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(p.latitude)) * Math.cos(rad(q.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function toPoint(value) {
  const lat = Number(value?.latitude ?? value?.lat);
  const lng = Number(value?.longitude ?? value?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { latitude: lat, longitude: lng };
}

export function formatDistance(meters) {
  if (meters == null || !Number.isFinite(meters)) return null;
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  const km = meters / 1000;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

export function formatDuration(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return null;
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

// Backend statuses -> what the rider is told. Raw provider errors never reach the screen.
const ERROR_MESSAGES = {
  NOT_CONFIGURED: 'Route service is not set up.',
  PROVIDER_AUTH_FAILED: 'Route service is not available right now.',
  QUOTA_EXCEEDED: 'Route service is busy. Trying again shortly.',
  PROVIDER_UNAVAILABLE: 'Google Maps is temporarily unavailable.',
  TIMEOUT: 'Route took too long to load.',
  NO_ROUTE: 'No road route found to this place.',
  INVALID_COORDINATES: 'This location is missing or invalid.',
  NETWORK: 'No connection. Check your internet.',
};

/** Calls the rider backend once and normalises the answer. */
export async function fetchRoadRoute(origin, destination, { signal } = {}) {
  const o = toPoint(origin);
  const d = toPoint(destination);
  if (!o || !d) return { status: 'ERROR', errorCode: 'INVALID_COORDINATES' };
  let payload;
  try {
    payload = await ApiClient.maps.route(o, d, { signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    return { status: 'ERROR', errorCode: err?.status ? 'PROVIDER_UNAVAILABLE' : 'NETWORK' };
  }
  const data = payload?.data;
  if ((payload?.status === 'OK' || payload?.status === 'STALE') && data) {
    const coordinates =
      Array.isArray(data.coordinates) && data.coordinates.length > 1 ? data.coordinates : decodePolyline(data.polyline);
    const meters = Number(data.distance?.valueMeters);
    const seconds = Number(data.duration?.valueSeconds);
    if (!Number.isFinite(meters) || !Number.isFinite(seconds) || coordinates.length < 2) {
      return { status: 'ERROR', errorCode: 'NO_ROUTE' };
    }
    return {
      status: payload.status === 'STALE' || data.stale ? 'STALE' : 'OK',
      coordinates,
      distanceMeters: meters,
      durationSeconds: seconds,
      travelMode: data.travelMode || null,
      calculatedAt: data.calculatedAt || new Date().toISOString(),
    };
  }
  return { status: 'ERROR', errorCode: payload?.status || 'NO_ROUTE' };
}

const EMPTY = {
  status: 'IDLE', // IDLE | LOADING | OK | STALE | ERROR
  coordinates: [],
  distanceMeters: null,
  durationSeconds: null,
  calculatedAt: null,
  errorCode: null,
  message: null,
};

/**
 * Live road route from `origin` (rider GPS) to `destination`. Returns the route state plus `retry()`.
 * When a newer request fails, the last good route stays visible and is marked STALE ("last updated route").
 */
export function useRoadRoute(origin, destination, { enabled = true } = {}) {
  const [state, setState] = useState(EMPTY);
  const last = useRef({ origin: null, destKey: null, at: 0, failures: 0, nextAllowedAt: 0 });
  const good = useRef(null);
  const inFlight = useRef(null);
  const latest = useRef({ origin: null, destination: null });
  const [tick, setTick] = useState(0);

  const o = toPoint(origin);
  const d = toPoint(destination);
  const destKey = d ? `${d.latitude.toFixed(5)},${d.longitude.toFixed(5)}` : null;

  // Keep the newest points for the request runner; declared first so it runs before the effects below.
  useEffect(() => {
    latest.current = { origin: o, destination: d };
  });

  const run = useCallback(async (reason) => {
    const { origin: from, destination: to } = latest.current;
    if (!from || !to) return;
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const key = `${to.latitude.toFixed(5)},${to.longitude.toFixed(5)}`;
    last.current = { ...last.current, origin: from, destKey: key, at: Date.now() };
    if (!good.current || reason === 'destination') {
      setState((s) => ({ ...EMPTY, status: 'LOADING', coordinates: reason === 'destination' ? [] : s.coordinates }));
    }
    try {
      const res = await fetchRoadRoute(from, to, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (res.status === 'OK' || res.status === 'STALE') {
        good.current = { ...res, destKey: key };
        last.current.failures = 0;
        last.current.nextAllowedAt = 0;
        setState({ ...EMPTY, ...res });
      } else {
        const failures = last.current.failures + 1;
        last.current.failures = failures;
        last.current.nextAllowedAt = Date.now() + Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** (failures - 1));
        const message = ERROR_MESSAGES[res.errorCode] || 'Unable to calculate route.';
        if (good.current && good.current.destKey === key) {
          setState({ ...EMPTY, ...good.current, status: 'STALE', errorCode: res.errorCode, message });
        } else {
          setState({ ...EMPTY, status: 'ERROR', errorCode: res.errorCode, message });
        }
      }
    } catch (err) {
      if (err?.name === 'AbortError' && inFlight.current !== controller) return; // superseded
      const failures = last.current.failures + 1;
      last.current.failures = failures;
      last.current.nextAllowedAt = Date.now() + Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** (failures - 1));
      const message = ERROR_MESSAGES.TIMEOUT;
      setState((s) =>
        good.current && good.current.destKey === key
          ? { ...EMPTY, ...good.current, status: 'STALE', errorCode: 'TIMEOUT', message }
          : { ...s, ...EMPTY, status: 'ERROR', errorCode: 'TIMEOUT', message }
      );
    } finally {
      clearTimeout(timer);
      if (inFlight.current === controller) inFlight.current = null;
    }
  }, []);

  // Decide whether this render's position/destination warrants a new request.
  useEffect(() => {
    if (!enabled || !o || !d) return;
    if (AppState.currentState && AppState.currentState !== 'active') return;
    const prev = last.current;
    const now = Date.now();
    if (prev.destKey !== destKey) {
      good.current = null;
      last.current.failures = 0;
      last.current.nextAllowedAt = 0;
      run('destination');
      return;
    }
    if (now < prev.nextAllowedAt) return;
    const moved = prev.origin ? straightLineMeters(prev.origin, o) : Infinity;
    if ((moved >= ROUTE_MOVE_METERS && now - prev.at >= ROUTE_MIN_INTERVAL_MS) || now - prev.at >= ROUTE_REFRESH_MS) {
      run('refresh');
    }
  }, [enabled, o?.latitude, o?.longitude, destKey, tick, run]); // eslint-disable-line react-hooks/exhaustive-deps

  // A slow clock so the 60 s refresh and backoff expiry happen even while the rider stands still.
  useEffect(() => {
    if (!enabled || !destKey) return undefined;
    const id = setInterval(() => setTick((t) => t + 1), 15_000);
    const sub = AppState.addEventListener?.('change', (next) => {
      if (next === 'active') setTick((t) => t + 1);
      else inFlight.current?.abort();
    });
    return () => {
      clearInterval(id);
      sub?.remove?.();
    };
  }, [enabled, destKey]);

  useEffect(() => () => inFlight.current?.abort(), []);

  const retry = useCallback(() => {
    last.current.failures = 0;
    last.current.nextAllowedAt = 0;
    run('retry');
  }, [run]);

  return { ...state, retry, hasOrigin: Boolean(o), hasDestination: Boolean(d) };
}
