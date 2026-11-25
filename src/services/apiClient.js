/**
 * Macra Raider API Client
 * Seamlessly connects the Expo / React Native frontend to the Macra Raider Backend API.
 * Default Base URL: http://localhost:5000/api/v1 (or Android emulator http://10.0.2.2:5000/api/v1)
 */

import Constants from 'expo-constants';
import { Platform } from 'react-native';

const getBaseUrl = () => {
  if (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  const port = (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_PORT) || '5000';

  // Automatically detect host LAN IP when accessing from browser / mobile web (e.g. 172.20.10.x, 192.168.x.x)
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      const protocol = window.location.protocol || 'http:';
      return `${protocol}//${host}:${port}/api/v1`;
    }
  }

  // Automatically extract host laptop IP when running in Expo Go on a mobile phone
  const hostUri = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoClient?.hostUri;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip && ip !== 'localhost' && ip !== '127.0.0.1') {
      return `http://${ip}:${port}/api/v1`;
    }
  }

  if (Platform.OS === 'android') {
    return `http://10.0.2.2:${port}/api/v1`;
  }
  return `http://localhost:${port}/api/v1`;
};

export const API_BASE_URL = getBaseUrl();

const TOKEN_KEY = 'macra_rider_token';
let authToken = null;

if (typeof window !== 'undefined' && window.localStorage) {
  try {
    authToken = window.localStorage.getItem(TOKEN_KEY) || null;
  } catch (e) {}
}

export const setAuthToken = (token) => {
  authToken = token;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      if (token) {
        window.localStorage.setItem(TOKEN_KEY, token);
      } else {
        window.localStorage.removeItem(TOKEN_KEY);
      }
    } catch (e) {}
  }
};

export const getAuthToken = () => {
  if (!authToken && typeof window !== 'undefined' && window.localStorage) {
    try {
      authToken = window.localStorage.getItem(TOKEN_KEY) || null;
    } catch (e) {}
  }
  return authToken;
};

let devLoginPromise = null;

/**
 * Ensures an active access token in development environments.
 * If user hasn't explicitly logged in, auto-authenticates with Arjun Rao demo credentials.
 */
export const ensureAuthToken = async () => {
  const existing = getAuthToken();
  if (existing) return existing;

  if (typeof window !== 'undefined') {
    if (devLoginPromise) return devLoginPromise;
    devLoginPromise = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      try {
        const otpRes = await fetch(`${API_BASE_URL}/auth/request-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumber: '9876543210' }),
          signal: controller.signal,
        });
        const otpData = await otpRes.json().catch(() => ({}));
        const code = otpData?.data?.otp || otpData?.data?.demoOtp;

        if (code) {
          const response = await fetch(`${API_BASE_URL}/auth/verify-otp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phoneNumber: '9876543210', otp: code }),
            signal: controller.signal,
          });
          clearTimeout(timer);
          const data = await response.json().catch(() => ({}));
          if (data?.data?.tokens?.accessToken) {
            setAuthToken(data.data.tokens.accessToken);
            return data.data.tokens.accessToken;
          }
        }
      } catch (e) {
        clearTimeout(timer);
        // Backend offline or unreachable
      } finally {
        devLoginPromise = null;
      }
      return null;
    })();
    return devLoginPromise;
  }
  return null;
};

// Fast in-memory cache for GET requests to optimize low-bandwidth (3G/4G) mobile performance
const getCache = new Map();
const GET_CACHE_TTL_MS = 15000;

export const clearApiCache = () => {
  getCache.clear();
};

async function request(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const cacheKey = `${method}:${endpoint}`;

  if (method === 'GET' && !options.forceRefresh) {
    const cached = getCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < GET_CACHE_TTL_MS) {
      return cached.data;
    }
  }

  // If not authenticated and hitting a protected endpoint, auto-bootstrap token in dev
  if (!getAuthToken() && !endpoint.startsWith('/auth/')) {
    await ensureAuthToken();
  }

  const url = `${API_BASE_URL}${endpoint}`;
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const timeoutMs = options.timeout || 2500;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: options.signal || controller.signal,
    });
    clearTimeout(timer);

    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      const errorMsg = json.message || json.error?.message || `Request failed with status ${response.status}`;
      const err = new Error(errorMsg);
      err.status = response.status;
      err.code = json.error?.code;
      err.details = json.error?.details;
      throw err;
    }

    if (method === 'GET') {
      getCache.set(cacheKey, { data: json.data, timestamp: Date.now() });
    } else {
      // Clear cache on write operations to keep state consistent
      getCache.clear();
    }

    return json.data;
  } catch (err) {
    clearTimeout(timer);
    // In low bandwidth 3G/4G or offline, return stale cached data if available
    if (method === 'GET') {
      const stale = getCache.get(cacheKey);
      if (stale) return stale.data;
    }
    throw err;
  }
}

export const ApiClient = {
  // ── Authentication ──────────────────────────────────────────────────────────
  auth: {
    requestOtp: (phoneNumber) =>
      request('/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber }),
      }),

    verifyOtp: async (phoneNumber, otp) => {
      const data = await request('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ phoneNumber, otp }),
      });
      if (data.tokens?.accessToken) {
        setAuthToken(data.tokens.accessToken);
      }
      return data;
    },

    refreshToken: (refreshToken) =>
      request('/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      }),

    logout: async () => {
      try {
        await request('/auth/logout', { method: 'POST' });
      } finally {
        setAuthToken(null);
      }
    },
  },

  // ── Raider Profile ──────────────────────────────────────────────────────────
  raiders: {
    getMe: () => request('/raiders/me'),
    updateMe: (profileData) =>
      request('/raiders/me', {
        method: 'PATCH',
        body: JSON.stringify(profileData),
      }),
    updateAvailability: (isOnline) =>
      request('/raiders/me/availability', {
        method: 'PATCH',
        body: JSON.stringify({ isOnline, status: isOnline ? 'online' : 'offline' }),
      }),
    updateVehicle: (vehicleData) =>
      request('/raiders/me/vehicle', {
        method: 'PATCH',
        body: JSON.stringify(vehicleData),
      }),
    getStatus: () => request('/raiders/me/status'),
  },

  // ── Assignments ─────────────────────────────────────────────────────────────
  assignments: {
    list: (status) =>
      request(`/assignments${status ? `?status=${encodeURIComponent(status)}` : ''}`),
    getById: (id) => request(`/assignments/${id}`),
    accept: (id) =>
      request(`/assignments/${id}/accept`, {
        method: 'POST',
      }),
    reject: (id, reason) =>
      request(`/assignments/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
    getHistory: () => request('/assignments/history'),
  },

  // ── Deliveries & Pickup ─────────────────────────────────────────────────────
  deliveries: {
    getActive: () => request('/deliveries/active'),
    getCompleted: () => request('/deliveries/completed'),

    markArrivedAtKitchen: (assignmentId) =>
      request(`/deliveries/assignments/${assignmentId}/arrived-kitchen`, {
        method: 'POST',
      }),

    toggleOrderBagCheck: (assignmentId, orderId) =>
      request(`/deliveries/assignments/${assignmentId}/orders/${orderId}/bag-check`, {
        method: 'PATCH',
      }),

    confirmKitchenPickup: (assignmentId, orderIds = []) =>
      request(`/deliveries/assignments/${assignmentId}/confirm-pickup`, {
        method: 'POST',
        body: JSON.stringify({ orderIds }),
      }),

    startOrderDelivery: (assignmentId, orderId) =>
      request(`/deliveries/assignments/${assignmentId}/orders/${orderId}/start-delivery`, {
        method: 'POST',
      }),

    markArrivedDoorstep: (assignmentId, orderId) =>
      request(`/deliveries/assignments/${assignmentId}/orders/${orderId}/doorstep`, {
        method: 'POST',
      }),

    markOrderDelivered: (assignmentId, orderId, notes) =>
      request(`/deliveries/assignments/${assignmentId}/orders/${orderId}/deliver`, {
        method: 'POST',
        body: JSON.stringify({ notes }),
      }),
  },

  // ── Tracking ────────────────────────────────────────────────────────────────
  tracking: {
    updateLocation: async (coords) => {
      if (!getAuthToken()) {
        await ensureAuthToken();
      }
      return request('/tracking/location', {
        method: 'POST',
        body: JSON.stringify(coords),
      });
    },
    getLatestLocation: (raiderId) => request(`/tracking/raiders/${raiderId}/latest`),
    getAssignmentTracking: (assignmentId) => request(`/tracking/assignments/${assignmentId}`),
    getOrderLiveTracking: (orderId) => request(`/tracking/orders/${orderId}`),
  },

  // ── Chat ────────────────────────────────────────────────────────────────────
  chat: {
    getConversations: () => request('/chat/conversations'),
    getConversationById: (id) => request(`/chat/conversations/${id}`),
    sendMessage: (convId, text) =>
      request(`/chat/conversations/${convId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      }),
    markAsRead: (convId) =>
      request(`/chat/conversations/${convId}/read`, {
        method: 'PATCH',
      }),
  },

  // ── Notifications ───────────────────────────────────────────────────────────
  notifications: {
    getNotifications: () => request('/notifications'),
    markAsRead: (id) =>
      request(`/notifications/${id}/read`, {
        method: 'PATCH',
      }),
    markAllAsRead: () =>
      request('/notifications/read-all', {
        method: 'PATCH',
      }),
  },
};

