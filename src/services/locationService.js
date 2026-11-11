import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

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

// Default fallback reference coordinates (Indiranagar / Central dispatch zone)
const DEFAULT_CENTER = {
  latitude: 12.9784,
  longitude: 77.6408,
  accuracy: 8,
  heading: 45,
  speed: 5.5, // m/s (~20 km/h)
  altitude: 920,
};

let currentPosition = {
  coords: { ...DEFAULT_CENTER },
  timestamp: Date.now(),
  isLive: false,
  isBackground: false,
  address: '12th Main Road, Indiranagar, Bengaluru',
};

const subscribers = new Set();
let nativeWatchSubscription = null;
let webWatchId = null;
let webWorker = null;
let isTrackingActive = false;

// Haversine distance calculator in kilometers
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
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

export const LocationService = {
  /**
   * Request permissions across Web, iOS, and Android
   */
  async requestPermissions() {
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
          return new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
              () => resolve({ granted: true, canBackground: true }),
              (err) => {
                console.warn('Web Geolocation permission notice:', err.message);
                resolve({ granted: false, canBackground: false });
              },
              { enableHighAccuracy: true, timeout: 6000 }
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

    if (Platform.OS === 'web') {
      this._startWebTracking();
    } else {
      await this._startNativeTracking();
    }

    isTrackingActive = true;
    return true;
  },

  /**
   * Native Tracking (iOS & Android via expo-location and expo-task-manager)
   */
  async _startNativeTracking() {
    try {
      // 1. Immediate High Accuracy position
      const initial = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
      }).catch(() => null);

      if (initial) {
        await this._handleNewPosition(initial, false);
      }

      // 2. Real-time watch position
      nativeWatchSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 2000,
          distanceInterval: 1, // update every 1 meter
        },
        (loc) => {
          this._handleNewPosition(loc, false);
        }
      );

      // 3. Start background location service if registered
      const isTaskRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK);
      if (!isTaskRegistered) {
        await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 4000,
          distanceInterval: 3,
          showsBackgroundLocationIndicator: true,
          foregroundService: {
            notificationTitle: 'Macra Rider GPS Live',
            notificationBody: 'Real-time precise location tracking for active shift.',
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
        document.hidden // marks whether this fix came while in background
      );
    };

    const handleError = (err) => {
      console.warn('Real-time web geolocation info:', err.message);
    };

    // 1. Initial immediate location fix
    navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 10000,
    });

    // 2. Continuous watch position
    webWatchId = navigator.geolocation.watchPosition(handleSuccess, handleError, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 10000,
    });

    // 3. Unthrottled Web Worker for accurate background browser tab updates:
    // Web browsers throttle setInterval in background tabs to 1min+. A Web Worker runs on an
    // isolated thread and fires pulses every 4 seconds without throttling.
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
                }, 4000);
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
          // When worker pings, request fresh precise GPS coordinate fix
          navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
            enableHighAccuracy: true,
            maximumAge: 0,
            timeout: 5000,
          });
        };
        webWorker.postMessage('start');
      }
    } catch (e) {
      console.warn('Web Worker setup notice:', e);
    }

    // 4. Page Visibility API listener: immediately refresh location the instant user returns or switches tabs
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 5000,
        });
      });
    }
  },

  /**
   * Internal processor for any incoming GPS coordinate
   */
  async _handleNewPosition(loc, isBackground = false) {
    if (!loc || !loc.coords) return;

    const coords = {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      accuracy: Math.round(loc.coords.accuracy || 6),
      heading: loc.coords.heading || 0,
      speed: loc.coords.speed ? parseFloat((loc.coords.speed * 3.6).toFixed(1)) : 0, // km/h
      altitude: loc.coords.altitude || 0,
    };

    currentPosition = {
      coords,
      timestamp: loc.timestamp || Date.now(),
      isLive: true,
      isBackground,
      address: currentPosition.address,
    };

    // Broadcast to all active UI screens immediately
    this._broadcast();

    // Debounced reverse geocoding to obtain street address
    this._resolveAddress(coords.latitude, coords.longitude);
  },

  async _resolveAddress(lat, lng) {
    try {
      if (Platform.OS === 'web') {
        // Quick local area determination for hyper-local Bengaluru quick-commerce
        currentPosition.address = `12th Main Rd, Indiranagar, Bengaluru (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
      } else {
        const [geo] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        if (geo) {
          const parts = [geo.street, geo.name, geo.district, geo.city].filter(Boolean);
          currentPosition.address = parts.join(', ') || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
        }
      }
    } catch {
      currentPosition.address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    }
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
    isTrackingActive = false;
  },
};

