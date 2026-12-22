import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { ApiClient, API_BASE_URL, getAuthToken } from './apiClient';

export const BACKGROUND_LOCATION_TASK = 'MACRA_RIDER_BACKGROUND_LOCATION';

// Define the background task for native devices at the module level
if (Platform.OS !== 'web') {
  TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
    if (error) {
      console.warn('Background location error:', error.message);
      return;
    }
    if (data) {
      const { locations } = data;
      if (locations && locations.length > 0) {
        const latest = locations[locations.length - 1];
        LocationService._handleNewPosition(latest, true);
      }
    }
  });
}

let savedLocation = null;
if (typeof window !== 'undefined' && window.localStorage) {
  try {
    const raw = window.localStorage.getItem('macra_real_location');
    if (raw) savedLocation = JSON.parse(raw);
  } catch (e) {}
}

let currentPosition = {
  coords: savedLocation?.coords || null,
  timestamp: Date.now(),
  isLive: Boolean(savedLocation?.coords),
  isBackground: false,
  address: savedLocation?.address || 'Acquiring real-time location...',
  suburb: savedLocation?.suburb || '',
  city: savedLocation?.city || '',
  road: savedLocation?.road || '',
};

// Real-time 5-second geolocation sync state
const MIN_DISPLACEMENT_METERS = 8; // Threshold distinguishing active movement vs stationary heartbeat
const MIN_SYNC_INTERVAL_MS = 5000; // Send updated location every 5 seconds while tracking is active

let lastSyncedPosition = {
  coords: null,
  timestamp: 0,
};

let syncTelemetry = {
  lastSyncedAt: null,
  displacementMeters: 0,
  status: 'traffic_idle', // 'traffic_idle' | 'moving_synced' | 'initializing'
  statusLabel: 'Standing By',
  syncedCount: 0,
  idleSkippedCount: 0,
};

const subscribers = new Set();
const backendSyncSubscribers = new Set();
let nativeWatchSubscription = null;
let webWatchId = null;
let webWorker = null;
let syncHeartbeatTimer = null;
let isTrackingActive = false;
let lastGeocodedCoords = null;
let lastGeocodedTime = 0;

// Haversine distance calculator in kilometers
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371; // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(2));
}

// Calculate dynamic ETA in minutes based on distance and speed (average 22 km/h city delivery)
export function calculateEtaMinutes(distanceKm, speedKmh = 22) {
  if (!distanceKm || distanceKm <= 0) return 1;
  const minutes = Math.ceil((distanceKm / speedKmh) * 60);
  return Math.max(minutes, 1);
}

/**
 * High-accuracy, deduplicated location formatter.
 * Ensures the rider always sees exact street/neighborhood and avoids "Hyderabad, Hyderabad".
 */
export function formatLocationName(loc = {}) {
  if (!loc) return 'Acquiring GPS...';
  const address = loc.address;
  const suburb = loc.suburb;
  const city = loc.city;
  const road = loc.road;
  const coords = loc.coords;

  // 1. If detailed address exists and is not generic
  if (address && typeof address === 'string') {
    const cleaned = address
      .replace(/,\s*Hyderabad,\s*Hyderabad/gi, ', Hyderabad')
      .replace(/,\s*India,\s*India/gi, ', India')
      .trim();
    const lower = cleaned.toLowerCase();
    if (
      lower !== 'hyderabad, hyderabad' &&
      lower !== 'hyderabad, india' &&
      lower !== 'hyderabad' &&
      !lower.startsWith('acquiring') &&
      lower !== 'current location'
    ) {
      const parts = cleaned.split(',').map((p) => p.trim()).filter(Boolean);
      const deduped = parts.filter((p, i) => parts.indexOf(p) === i);
      if (deduped.length > 3) {
        return deduped.slice(0, 3).join(', ');
      }
      return deduped.join(', ');
    }
  }

  // 2. Build from road, suburb, city
  const meaningfulParts = [];
  if (road) meaningfulParts.push(road);
  if (suburb && (!city || suburb.toLowerCase() !== city.toLowerCase())) {
    meaningfulParts.push(suburb);
  }
  if (city) {
    if (!meaningfulParts.some((p) => p.toLowerCase().includes(city.toLowerCase()))) {
      meaningfulParts.push(city);
    }
  }
  if (meaningfulParts.length > 0) {
    return meaningfulParts.join(', ');
  }

  if (suburb && city && suburb.toLowerCase() !== city.toLowerCase()) {
    return `${suburb}, ${city}`;
  }
  if (suburb) return `${suburb}, Hyderabad`;
  if (city) return city;
  if (coords) return `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`;
  return 'Current Location';
}

export const LocationService = {
  /**
   * Check permissions status without triggering prompt
   */
  async checkPermissions() {
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
          try {
            const status = await navigator.permissions.query({ name: 'geolocation' });
            return {
              granted: status.state === 'granted',
              denied: status.state === 'denied',
              prompt: status.state === 'prompt',
            };
          } catch {
            // Some browsers do not support permissions.query for geolocation
          }
        }
        return {
          granted: currentPosition.isLive && currentPosition.coords !== null,
          denied: false,
          prompt: !currentPosition.isLive,
        };
      }

      const { status } = await Location.getForegroundPermissionsAsync();
      return {
        granted: status === 'granted',
        denied: status === 'denied',
        prompt: status === 'undetermined',
      };
    } catch {
      return { granted: false, denied: false, prompt: true };
    }
  },

  /**
   * Request permissions across Web, iOS, and Android
   */
  async requestPermissions() {
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
          return new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                this._handleNewPosition(
                  {
                    coords: {
                      latitude: pos.coords.latitude,
                      longitude: pos.coords.longitude,
                      accuracy: Math.round(pos.coords.accuracy || 5),
                      heading: pos.coords.heading || 0,
                      speed: pos.coords.speed || 0,
                      altitude: pos.coords.altitude || 0,
                    },
                    timestamp: pos.timestamp,
                  },
                  false
                );
                resolve({ granted: true, canBackground: true });
              },
              (err) => {
                console.warn('Web Geolocation permission notice:', err.message);
                resolve({ granted: false, canBackground: false });
              },
              { enableHighAccuracy: true, timeout: 8000 }
            );
          });
        }
        return { granted: false, canBackground: false };
      }

      // 1. Foreground Permission
      const { status: fgStatus } = await Location.requestForegroundPermissionsAsync();
      if (fgStatus !== 'granted') {
        return { granted: false, canBackground: false };
      }

      // 2. Background Permission (iOS / Android)
      let bgGranted = false;
      try {
        const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();
        bgGranted = bgStatus === 'granted';
      } catch (e) {
        console.warn('Background permission request fallback:', e);
      }

      return { granted: true, canBackground: bgGranted };
    } catch (err) {
      console.warn('Permission check failed:', err);
      return { granted: false, canBackground: false };
    }
  },

  /**
   * Start Real-Time Foreground & Background Tracking
   */
  async startTracking() {
    if (isTrackingActive) return true;

    const { granted } = await this.requestPermissions();
    if (!granted) return false;

    if (Platform.OS === 'web') {
      this._startWebTracking();
    } else {
      await this._startNativeTracking();
    }

    if (syncHeartbeatTimer) clearInterval(syncHeartbeatTimer);
    syncHeartbeatTimer = setInterval(() => {
      this.syncNow();
    }, MIN_SYNC_INTERVAL_MS);

    isTrackingActive = true;
    this.syncNow(true);
    return true;
  },

  /**
   * Native Tracking (iOS & Android via expo-location and expo-task-manager)
   */
  async _startNativeTracking() {
    try {
      // 1. Immediate position fix (battery-friendly High accuracy instead of BestForNavigation)
      const initial = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      }).catch(() => null);

      if (initial) {
        await this._handleNewPosition(initial, false);
      }

      // 2. Real-time watch position tuned for 2-4GB RAM Android & battery efficiency
      nativeWatchSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 8000,
          distanceInterval: 10,
        },
        (loc) => {
          this._handleNewPosition(loc, false);
        }
      );

      // 3. Start background location service if registered
      const isTaskRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK);
      if (!isTaskRegistered) {
        await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 12000,
          distanceInterval: 15,
          showsBackgroundLocationIndicator: true,
          foregroundService: {
            notificationTitle: 'Macra Rider GPS Live',
            notificationBody: 'Location tracking active during shift.',
            notificationColor: '#FF2B85',
          },
        }).catch((e) => console.warn('Background location start notice:', e));
      }
    } catch (err) {
      console.warn('Native tracking init error:', err);
    }
  },

  /**
   * Web Tracking: High accuracy foreground + Unthrottled Web Worker for Background tab tracking
   */
  _startWebTracking() {
    this.initInternetGeolocation().catch(() => {});
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;

    const handleSuccess = (pos) => {
      this._handleNewPosition(
        {
          coords: {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: Math.round(pos.coords.accuracy || 5),
            heading: pos.coords.heading || 0,
            speed: pos.coords.speed || 0,
            altitude: pos.coords.altitude || 0,
          },
          timestamp: pos.timestamp,
        },
        typeof document !== 'undefined' ? document.hidden : false
      );
    };

    const handleError = (err) => {
      // Ignore normal background tab timeout code 3
      if (err?.code !== 3) {
        console.warn('Geolocation update notice:', err?.message || err);
      }
    };

    // 1. Initial immediate location fix (with graceful timeout)
    navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
      enableHighAccuracy: true,
      maximumAge: 10000,
      timeout: 20000,
    });

    // 2. Continuous watch position
    webWatchId = navigator.geolocation.watchPosition(handleSuccess, handleError, {
      enableHighAccuracy: true,
      maximumAge: 10000,
      timeout: 25000,
    });

    // 3. Unthrottled Web Worker for accurate background browser tab updates:
    try {
      if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
        const workerBlob = new Blob(
          [
            `
            let timer = null;
            self.onmessage = function(e) {
              if (e.data === 'start') {
                if (timer) clearInterval(timer);
                timer = setInterval(function() {
                  self.postMessage('ping');
                }, 5000);
              } else if (e.data === 'stop') {
                if (timer) clearInterval(timer);
                timer = null;
              }
            };
            `,
          ],
          { type: 'application/javascript' }
        );

        webWorker = new Worker(URL.createObjectURL(workerBlob));
        webWorker.onmessage = () => {
          navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
            enableHighAccuracy: true,
            maximumAge: 10000,
            timeout: 20000,
          });
        };
        webWorker.postMessage('start');
      }
    } catch (e) {
      console.warn('Web Worker setup notice:', e);
    }

    // 4. Page Visibility API listener: refresh location when user returns to tab
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
            enableHighAccuracy: true,
            maximumAge: 5000,
            timeout: 15000,
          });
        }
      });
    }
  },

  /**
   * Internal processor for incoming GPS coordinates
   */
  async _handleNewPosition(loc, isBackground = false) {
    if (!loc || !loc.coords) return;

    const coords = {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      accuracy: Math.round(loc.coords.accuracy || 5),
      heading: loc.coords.heading || 0,
      speed: loc.coords.speed ? parseFloat((loc.coords.speed * 3.6).toFixed(1)) : 0, // km/h
      altitude: loc.coords.altitude || 0,
    };

    const isTransitioningFromIp = currentPosition.isFromIp;

    currentPosition = {
      coords,
      timestamp: loc.timestamp || Date.now(),
      isLive: true,
      isBackground,
      isFromIp: false,
      address: isTransitioningFromIp ? 'Locating street...' : currentPosition.address,
      suburb: currentPosition.suburb,
      city: currentPosition.city,
      road: currentPosition.road,
    };

    // Broadcast to all active UI screens immediately
    this._broadcast();

    // Calculate displacement & trigger backend sync every 5s only if rider moved >= 8m
    this._processBackendSync(coords, currentPosition.timestamp);

    // Reverse geocoding to resolve real address (debounced and cached)
    this._resolveAddress(coords.latitude, coords.longitude, isTransitioningFromIp);
  },

  /**
   * Force an immediate backend sync using the latest valid coordinates.
   */
  syncNow(force = false) {
    if (!getAuthToken()) return false;
    const coords = currentPosition?.coords;
    const lat = Number(coords?.latitude);
    const lng = Number(coords?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
      return false;
    }

    const now = Date.now();
    const timeSinceLastSyncMs = now - (lastSyncedPosition.timestamp || 0);
    if (!force && timeSinceLastSyncMs < MIN_SYNC_INTERVAL_MS - 250) {
      return false;
    }

    this._processBackendSync(
      {
        latitude: lat,
        longitude: lng,
        accuracy: coords?.accuracy,
        heading: coords?.heading,
        speed: coords?.speed,
      },
      now,
      true
    );
    return true;
  },

  /**
   * Real-time 5-second location sync logic:
   * - Sends updated GPS coordinates to the backend every 5 seconds regardless of displacement.
   */
  _processBackendSync(coords, timestamp, forceHeartbeat = false) {
    const now = timestamp || Date.now();

    // 1. First GPS fix acquired
    if (!lastSyncedPosition.coords) {
      lastSyncedPosition = {
        coords: { ...coords },
        timestamp: now,
      };
      syncTelemetry = {
        lastSyncedAt: new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        displacementMeters: 0,
        status: 'moving_synced',
        statusLabel: 'GPS Initialized · 5s Live Sync',
        syncedCount: 1,
        idleSkippedCount: 0,
      };
      this._emitBackendSync(coords, 0, now);
      return;
    }

    // 2. Calculate Haversine displacement from last synced position
    const distanceKm = calculateDistanceKm(
      lastSyncedPosition.coords.latitude,
      lastSyncedPosition.coords.longitude,
      coords.latitude,
      coords.longitude
    );
    const displacementMeters = distanceKm !== null ? Math.round(distanceKm * 1000) : 0;
    const timeSinceLastSyncMs = now - lastSyncedPosition.timestamp;

    // 3. Send update whenever the 5s window elapses (even if stationary / < 8m)
    if (timeSinceLastSyncMs >= MIN_SYNC_INTERVAL_MS || (forceHeartbeat && timeSinceLastSyncMs >= MIN_SYNC_INTERVAL_MS - 250)) {
      lastSyncedPosition = {
        coords: { ...coords },
        timestamp: now,
      };
      const isStationary = displacementMeters < MIN_DISPLACEMENT_METERS;
      syncTelemetry.displacementMeters = displacementMeters;
      syncTelemetry.syncedCount += 1;
      syncTelemetry.lastSyncedAt = new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      syncTelemetry.status = 'moving_synced';
      syncTelemetry.statusLabel = isStationary
        ? 'Live · 5s Heartbeat Sync'
        : `Moving (Δ${displacementMeters}m) · 5s Live Sync`;

      this._emitBackendSync(coords, displacementMeters, now);
    } else {
      syncTelemetry.displacementMeters = displacementMeters;
      syncTelemetry.status = 'moving_throttled';
      syncTelemetry.statusLabel = `Live · Syncing in ${Math.max(1, Math.ceil((MIN_SYNC_INTERVAL_MS - timeSinceLastSyncMs) / 1000))}s`;
    }
  },

  _emitBackendSync(coords, displacementMeters, timestamp = Date.now()) {
    const payload = {
      coords,
      displacementMeters,
      speedKmh: coords.speed || 0,
      timestamp,
      status: displacementMeters < MIN_DISPLACEMENT_METERS ? 'heartbeat_synced' : 'active_moving',
    };

    // Forward to backend tracking endpoint only when authenticated
    if (getAuthToken()) {
      const lat = Number(coords.latitude);
      const lng = Number(coords.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        const body = {
          latitude: lat,
          longitude: lng,
          capturedAt: new Date(timestamp).toISOString(),
        };
        const accuracy = Number(coords.accuracy);
        if (Number.isFinite(accuracy) && accuracy >= 0) body.accuracy = accuracy;
        const heading = Number(coords.heading);
        if (Number.isFinite(heading) && heading >= 0 && heading <= 360) body.heading = heading;
        const speed = Number(coords.speed);
        if (Number.isFinite(speed) && speed >= 0) body.speed = speed;

        try {
          ApiClient.tracking.updateLocation(body).catch(() => {});
        } catch {
          // Ignore if offline
        }
      }
    }

    backendSyncSubscribers.forEach((fn) => {
      try {
        fn(payload);
      } catch (err) {
        console.warn('Backend sync subscriber error:', err);
      }
    });
  },

  /**
   * Subscribe to backend sync updates (fires every 5s only during movement)
   */
  onBackendSync(callback) {
    backendSyncSubscribers.add(callback);
    return () => {
      backendSyncSubscribers.delete(callback);
    };
  },

  getSyncTelemetry() {
    return { ...syncTelemetry };
  },

  /**
   * Real-time Internet Geolocation Bootstrap:
   * Uses public internet geolocation (geojs.io / ipwho.is) with fast 2s timeout
   * to immediately acquire the genuine location without stalling on slow 3G/4G networks.
   */
  async initInternetGeolocation() {
    try {
      let lat = null;
      let lng = null;
      let city = '';
      let region = '';

      const fetchWithTimeout = async (url, ms = 2000) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), ms);
        try {
          const res = await fetch(url, { signal: controller.signal });
          clearTimeout(timer);
          return res;
        } catch (e) {
          clearTimeout(timer);
          return null;
        }
      };

      // 1. Try geojs.io (Fast, free, reliable)
      try {
        const res = await fetchWithTimeout('https://get.geojs.io/v1/ip/geo.json', 2000);
        if (res && res.ok) {
          const data = await res.json();
          lat = parseFloat(data.latitude);
          lng = parseFloat(data.longitude);
          city = data.city || '';
          region = data.region || '';
        }
      } catch (e) {}

      // 2. Fallback to ipwho.is if geojs was blocked
      if (!lat || !lng) {
        try {
          const res = await fetchWithTimeout('https://ipwho.is/', 2000);
          if (res && res.ok) {
            const data = await res.json();
            if (data.success && data.latitude && data.longitude) {
              lat = parseFloat(data.latitude);
              lng = parseFloat(data.longitude);
              city = data.city || '';
              region = data.region || '';
            }
          }
        } catch (e) {}
      }

      if (lat && lng && !isNaN(lat) && !isNaN(lng)) {
        // If device GPS hasn't provided a high-accuracy fix yet, seed with real internet coordinates
        if (!currentPosition.coords || currentPosition.isFromIp) {
          currentPosition.coords = {
            latitude: lat,
            longitude: lng,
            accuracy: 40,
            heading: 0,
            speed: 0,
            altitude: 0,
          };
          currentPosition.isLive = true;
          currentPosition.isFromIp = true;
          currentPosition.suburb = city || region || 'Local Area';
          currentPosition.city = city || region || 'Telangana';
          currentPosition.address = `${city ? `${city}, ` : ''}${region || 'India'}`;
          this._broadcast();
          this._resolveAddress(lat, lng);
        }
      }
    } catch (err) {
      console.warn('Internet geolocation initialization notice:', err);
    }
  },

  /**
   * Real-world Internet Reverse Geocoding via High-Precision Multi-Tier Providers:
   * 1. Backend Server-Side Nominatim / Google Maps
   * 2. Photon API (OpenStreetMap CORS-enabled for web browsers, highly detailed down to street/building)
   * 3. BigDataCloud Client Reverse Geocoder
   * Resolves the exact road, neighbourhood, suburb, and city for any GPS coordinates.
   */
  async _resolveAddress(lat, lng, force = false) {
    if (!lat || !lng) return;

    const now = Date.now();
    const isGenericAddress =
      !currentPosition.address ||
      currentPosition.isFromIp ||
      currentPosition.address.toLowerCase().includes('hyderabad, hyderabad') ||
      currentPosition.address.toLowerCase() === 'hyderabad, india' ||
      currentPosition.address.startsWith('Acquiring') ||
      currentPosition.address.startsWith('Locating');

    if (!force && !isGenericAddress && lastGeocodedCoords) {
      const distKm = calculateDistanceKm(lastGeocodedCoords.latitude, lastGeocodedCoords.longitude, lat, lng);
      // Skip if rider moved less than 50 meters and less than 30s elapsed
      if (distKm !== null && distKm < 0.05 && (now - lastGeocodedTime) < 30000) {
        return;
      }
    }
    lastGeocodedCoords = { latitude: lat, longitude: lng };
    lastGeocodedTime = now;

    const fetchFast = async (url, ms = 2000, headers = undefined) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), ms);
      try {
        const res = await fetch(url, { signal: controller.signal, ...(headers ? { headers } : {}) });
        clearTimeout(timer);
        return res;
      } catch (e) {
        clearTimeout(timer);
        return null;
      }
    };

    // 1. Try authenticated backend high-accuracy reverse-geocoder when signed in
    try {
      const token = getAuthToken();
      let backendRes = token
        ? await fetchFast(
            `${API_BASE_URL}/maps/reverse-geocode?lat=${lat}&lng=${lng}`,
            1500,
            { Authorization: `Bearer ${token}` }
          )
        : null;
      if (backendRes && backendRes.ok) {
        const json = await backendRes.json();
        const data = json.data;
        if (data && data.formattedAddress) {
          currentPosition.address = data.formattedAddress;
          currentPosition.suburb = data.suburb || data.city || 'Local Area';
          currentPosition.city = data.city || 'Hyderabad';
          currentPosition.road = data.road || '';
          currentPosition.isFromIp = false;

          if (typeof window !== 'undefined' && window.localStorage) {
            try {
              window.localStorage.setItem('macra_real_location', JSON.stringify({
                coords: { latitude: lat, longitude: lng },
                address: currentPosition.address,
                suburb: currentPosition.suburb,
                city: currentPosition.city,
                road: currentPosition.road,
              }));
            } catch (e) {}
          }

          this._broadcast();
          return;
        }
      }
    } catch (e) {
      // Backend not yet reachable, proceed to client fallback
    }

    // 2. High-precision Photon geocoder (OpenStreetMap-powered, CORS enabled for browsers, returns street, locality, district)
    try {
      const photonRes = await fetchFast(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}`, 2000);
      if (photonRes && photonRes.ok) {
        const pData = await photonRes.json();
        const feat = pData?.features?.[0]?.properties;
        if (feat) {
          const road = feat.street || feat.name || '';
          const locality = feat.locality || '';
          const district = feat.district || feat.county || '';
          const suburb = locality || district || 'Local Area';
          const city = feat.city || 'Hyderabad';

          // Build clean, deduplicated parts
          const parts = [road, locality, district !== locality ? district : '', city].filter(Boolean);
          const dedupedParts = parts.filter((p, i) => parts.indexOf(p) === i);
          const fullAddress = dedupedParts.join(', ');

          currentPosition.address = fullAddress || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
          currentPosition.suburb = suburb;
          currentPosition.city = city;
          currentPosition.road = road;
          currentPosition.isFromIp = false;

          if (typeof window !== 'undefined' && window.localStorage) {
            try {
              window.localStorage.setItem('macra_real_location', JSON.stringify({
                coords: { latitude: lat, longitude: lng },
                address: currentPosition.address,
                suburb: currentPosition.suburb,
                city: currentPosition.city,
                road: currentPosition.road,
              }));
            } catch (e) {}
          }

          this._broadcast();
          return;
        }
      }
    } catch (e) {
      // Photon fallback to BigDataCloud
    }

    // 3. Try BigDataCloud CORS-compliant free client reverse geocoder (Designed for web browsers)
    try {
      const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
      const res = await fetchFast(bdcUrl, 2000);
      if (res && res.ok) {
        const data = await res.json();
        if (data) {
          const locality = data.locality || '';
          const city = data.city || data.principalSubdivision || 'Hyderabad';
          const state = data.principalSubdivision || 'Telangana';
          const granularAdmin = data.localityInfo?.administrative?.find(
            (a) => a.adminLevel && a.adminLevel >= 8 && a.name && !a.name.toLowerCase().includes('district')
          )?.name || '';
          const road = data.localityInfo?.administrative?.[data.localityInfo.administrative.length - 1]?.name || '';

          const displayParts = [granularAdmin || road, locality !== city ? locality : '', city, state]
            .map((s) => s?.trim())
            .filter(Boolean);
          const dedupedParts = displayParts.filter((p, i) => displayParts.indexOf(p) === i);
          const fullDisplay = dedupedParts.length > 0 ? dedupedParts.join(', ') : `${locality}, ${city}`;

          currentPosition.address = fullDisplay || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
          currentPosition.suburb = granularAdmin || (locality !== city ? locality : '') || city || 'Local Area';
          currentPosition.city = city || state || 'Telangana';
          currentPosition.road = road || '';
          currentPosition.isFromIp = false;

          if (typeof window !== 'undefined' && window.localStorage) {
            try {
              window.localStorage.setItem('macra_real_location', JSON.stringify({
                coords: { latitude: lat, longitude: lng },
                address: currentPosition.address,
                suburb: currentPosition.suburb,
                city: currentPosition.city,
                road: currentPosition.road,
              }));
            } catch (e) {}
          }

          this._broadcast();
          return;
        }
      }
    } catch (err) {
      // Ignore network notice
    }

    // 4. Native fallback if on iOS / Android
    if (Platform.OS !== 'web') {
      try {
        const [geo] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }).catch(() => []);
        if (geo) {
          const parts = [geo.street, geo.name, geo.district, geo.city].filter(Boolean);
          const dedupedParts = parts.filter((p, i) => parts.indexOf(p) === i);
          if (dedupedParts.length > 0) {
            currentPosition.address = dedupedParts.join(', ');
            currentPosition.suburb = geo.district || geo.name || 'Local Zone';
            currentPosition.city = geo.city || '';
            currentPosition.isFromIp = false;
            this._broadcast();
            return;
          }
        }
      } catch (e) {}
    }

    currentPosition.address = currentPosition.address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    this._broadcast();
  },

  _broadcast() {
    subscribers.forEach((fn) => {
      try {
        fn(currentPosition);
      } catch (err) {
        console.warn('Location subscriber error:', err);
      }
    });
  },

  getCurrentPosition() {
    return currentPosition;
  },

  /**
   * Subscribe to live real-time location stream
   */
  subscribe(callback) {
    subscribers.add(callback);
    callback(currentPosition);

    if (!isTrackingActive) {
      this.startTracking();
    }

    return () => {
      subscribers.delete(callback);
    };
  },

  /**
   * Stop tracking
   */
  stopTracking() {
    if (nativeWatchSubscription) {
      nativeWatchSubscription.remove();
      nativeWatchSubscription = null;
    }
    if (webWatchId !== null && typeof navigator !== 'undefined') {
      navigator.geolocation.clearWatch(webWatchId);
      webWatchId = null;
    }
    if (webWorker) {
      webWorker.postMessage('stop');
      webWorker.terminate();
      webWorker = null;
    }
    if (syncHeartbeatTimer) {
      clearInterval(syncHeartbeatTimer);
      syncHeartbeatTimer = null;
    }
    if (Platform.OS !== 'web' && TaskManager?.isTaskRegisteredAsync) {
      TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK)
        .then((registered) => {
          if (registered) {
            return Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK).catch(() => {});
          }
          return null;
        })
        .catch(() => {});
    }
    isTrackingActive = false;
  },
};

// Automatically kick off internet geolocation immediately in browser environments
if (typeof window !== 'undefined') {
  setTimeout(() => {
    LocationService.initInternetGeolocation().catch(() => {});
  }, 50);
}
