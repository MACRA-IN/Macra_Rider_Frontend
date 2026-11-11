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

let currentPosition = {
  coords: null, // Only populated when genuine GPS fix is acquired
  timestamp: null,
  isLive: false,
  isBackground: false,
  address: 'Acquiring real-time location...',
};

const subscribers = new Set();
let nativeWatchSubscription = null;
let webWatchId = null;
let webWorker = null;
let isTrackingActive = false;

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
        typeof document !== 'undefined' ? document.hidden : false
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

    // 4. Page Visibility API listener: immediately refresh location the instant user returns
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

    currentPosition = {
      coords,
      timestamp: loc.timestamp || Date.now(),
      isLive: true,
      isBackground,
      address: currentPosition.address,
    };

    // Broadcast to all active UI screens immediately
    this._broadcast();

    // Reverse geocoding to resolve real address
    this._resolveAddress(coords.latitude, coords.longitude);
  },

  async _resolveAddress(lat, lng) {
    try {
      if (Platform.OS === 'web') {
        // Reverse geocoding in English via Nominatim with accept-language=en
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=en`,
          {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          }
        );
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          const road =
            data.address?.road ||
            data.address?.residential ||
            data.address?.pedestrian;
          const suburb =
            data.address?.suburb ||
            data.address?.neighbourhood ||
            data.address?.subdistrict ||
            data.address?.city_district;
          const city =
            data.address?.city ||
            data.address?.town ||
            data.address?.state_district ||
            data.address?.state;

          const parts = [road, suburb, city].filter(Boolean);
          if (parts.length > 0) {
            currentPosition.address = parts.join(', ');
            currentPosition.suburb = suburb || road || 'Local Zone';
            currentPosition.city = city || '';
            this._broadcast();
            return;
          }
        }
      } else {
        const [geo] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        if (geo) {
          const parts = [geo.street, geo.name, geo.district, geo.city].filter(Boolean);
          if (parts.length > 0) {
            currentPosition.address = parts.join(', ');
            currentPosition.suburb = geo.district || geo.name || 'Local Zone';
            currentPosition.city = geo.city || '';
            this._broadcast();
            return;
          }
        }
      }
    } catch {
      // Fallback to formatted coordinates
    }

    currentPosition.address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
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
