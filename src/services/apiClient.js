/**
 * Macra Raider API Client
 * Seamlessly connects the Expo / React Native frontend to the Macra Raider Backend API.
 * Override via EXPO_PUBLIC_API_URL in .env.local (e.g. http://localhost:5000/api/v1 for local backend).
 */

const getBaseUrl = () => {
  if (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  return 'https://rider.34-100-197-170.sslip.io/api/v1';
};

export const API_BASE_URL = getBaseUrl();

import { getSecureItem, setSecureItem, deleteSecureItem } from './tokenStorage';

const TOKEN_KEY = 'macra_rider_token';
const REFRESH_TOKEN_KEY = 'macra_rider_refresh_token';
let authToken = null;
let refreshTokenValue = null;
let refreshPromise = null;
let nativeHydrated = false;

export const hydrateAuthTokens = async () => {
  if (nativeHydrated) return { authToken, refreshToken: refreshTokenValue };
  try {
    const [storedAccess, storedRefresh] = await Promise.all([
      getSecureItem(TOKEN_KEY),
      getSecureItem(REFRESH_TOKEN_KEY),
    ]);
    if (storedAccess && !authToken) authToken = storedAccess;
    if (storedRefresh && !refreshTokenValue) refreshTokenValue = storedRefresh;
  } catch {}
  nativeHydrated = true;
  return { authToken, refreshToken: refreshTokenValue };
};

const getWebStorage = () => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage || window.sessionStorage || null;
  } catch {
    return null;
  }
};

(() => {
  const storage = getWebStorage();
  if (!storage) return;
  try {
    authToken = storage.getItem(TOKEN_KEY) || null;
    refreshTokenValue = storage.getItem(REFRESH_TOKEN_KEY) || null;
    // One-time migration from legacy sessionStorage if present
    if (!authToken && window.sessionStorage) {
      const legacyToken = window.sessionStorage.getItem(TOKEN_KEY);
      if (legacyToken) {
        authToken = legacyToken;
        storage.setItem(TOKEN_KEY, legacyToken);
        window.sessionStorage.removeItem(TOKEN_KEY);
      }
    }
    if (!refreshTokenValue && window.sessionStorage) {
      const legacyRefresh = window.sessionStorage.getItem(REFRESH_TOKEN_KEY);
      if (legacyRefresh) {
        refreshTokenValue = legacyRefresh;
        storage.setItem(REFRESH_TOKEN_KEY, legacyRefresh);
        window.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
      }
    }
  } catch {}
})();

export const setAuthToken = (token) => {
  authToken = token || null;
  if (token) {
    setSecureItem(TOKEN_KEY, token).catch(() => {});
  } else {
    deleteSecureItem(TOKEN_KEY).catch(() => {});
  }
};

export const getAuthToken = () => {
  if (!authToken) {
    const storage = getWebStorage();
    if (storage) {
      try {
        authToken = storage.getItem(TOKEN_KEY) || null;
      } catch {}
    }
  }
  return authToken;
};

export const setRefreshToken = (token) => {
  refreshTokenValue = token || null;
  if (token) {
    setSecureItem(REFRESH_TOKEN_KEY, token).catch(() => {});
  } else {
    deleteSecureItem(REFRESH_TOKEN_KEY).catch(() => {});
  }
};

export const getRefreshToken = () => {
  if (!refreshTokenValue) {
    const storage = getWebStorage();
    if (storage) {
      try {
        refreshTokenValue = storage.getItem(REFRESH_TOKEN_KEY) || null;
      } catch {}
    }
  }
  return refreshTokenValue;
};

export async function tryRefreshAccessToken() {
  const currentRefresh = getRefreshToken();
  if (!currentRefresh) return false;
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: currentRefresh }),
        signal: controller.signal,
      });
      const json = await response.json().catch(() => ({}));
      const tokens = json?.data || json;
      if (!response.ok || !tokens?.accessToken) {
        setAuthToken(null);
        setRefreshToken(null);
        return false;
      }
      setAuthToken(tokens.accessToken);
      if (tokens.refreshToken) setRefreshToken(tokens.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

/** Returns the signed-in rider's token. There is no automatic demo login. */
export const ensureAuthToken = async () => getAuthToken();

// Fast in-memory cache for GET requests to optimize low-bandwidth (3G/4G) mobile performance
const getCache = new Map();
const GET_CACHE_TTL_MS = 15000;

export const clearApiCache = () => {
  getCache.clear();
};

async function request(endpoint, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const cacheKey = `${method}:${endpoint}`;

  // Hard-block order/delivery/COD mutations while offline (no offline queue)
  if (
    method !== 'GET' &&
    method !== 'HEAD' &&
    typeof navigator !== 'undefined' &&
    navigator.onLine === false
  ) {
    const err = new Error('You are offline. Reconnect to perform this action.');
    err.code = 'OFFLINE';
    throw err;
  }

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

  const timeoutMs = options.timeout || 25000;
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
    if (response.status === 401 && !endpoint.startsWith('/auth/') && !options._retried) {
      const refreshed = await tryRefreshAccessToken();
      if (refreshed) {
        return request(endpoint, { ...options, _retried: true });
      }
    }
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
    } else if (!options.skipCacheClear) {
      // Clear cache on write operations to keep state consistent (GPS pings pass skipCacheClear: true)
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
    if (err?.name === 'AbortError') {
      const timeoutErr = new Error('The request timed out. Check your connection and try again.');
      timeoutErr.code = 'TIMEOUT';
      throw timeoutErr;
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
      if (data.tokens?.refreshToken) {
        setRefreshToken(data.tokens.refreshToken);
      }
      return data;
    },

    refreshToken: (refreshToken) =>
      request('/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      }),

    logout: async () => {
      const rt = getRefreshToken();
      try {
        await request('/auth/logout', {
          method: 'POST',
          ...(rt ? { body: JSON.stringify({ refreshToken: rt }) } : {}),
        });
      } finally {
        setAuthToken(null);
        setRefreshToken(null);
      }
    },
  },

  // ── Raider Profile ──────────────────────────────────────────────────────────
  raiders: {
    getMe: () => request('/rider/me'),
    updateMe: (profileData) =>
      request('/rider/me', {
        method: 'PATCH',
        body: JSON.stringify(profileData),
      }),
    updateAvailability: (isOnline) =>
      request('/rider/me/availability', {
        method: 'PATCH',
        body: JSON.stringify({ isOnline, status: isOnline ? 'online' : 'offline' }),
      }),
    updateVehicle: (vehicleData) =>
      request('/rider/me/vehicle', {
        method: 'PATCH',
        body: JSON.stringify(vehicleData),
      }),
    getStatus: () => request('/rider/me/status', { forceRefresh: true }),
  },

  // ── Assignments ─────────────────────────────────────────────────────────────
  assignments: {
    // Always fresh: a new delivery must show up as soon as it is assigned.
    list: (status) =>
      request(`/assignments${status ? `?status=${encodeURIComponent(status)}` : ''}`, { forceRefresh: true }),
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
    getCompleted: (options = {}) => request('/deliveries/completed', options),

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

    // COD orders must send the cash amount collected; the server checks it equals the amount due.
    markOrderDelivered: (assignmentId, orderId, deliveryCode, notes, cashCollectedAmount) =>
      request(`/deliveries/assignments/${assignmentId}/orders/${orderId}/deliver`, {
        method: 'POST',
        body: JSON.stringify({
          deliveryCode,
          ...(notes ? { notes } : {}),
          ...(cashCollectedAmount != null ? { cashCollectedAmount } : {}),
        }),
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
        skipCacheClear: true,
      });
    },
    getLatestLocation: (raiderId) => request(`/tracking/raiders/${raiderId}/latest`),
    getAssignmentTracking: (assignmentId) => request(`/tracking/assignments/${assignmentId}`),
    getOrderLiveTracking: (orderId) => request(`/tracking/orders/${orderId}`),
  },

  // ── Chat ────────────────────────────────────────────────────────────────────
  chat: {
    getConversations: () => request('/chat/conversations', { forceRefresh: true }),
    getConversationById: (id, { limit = 40, before } = {}) => {
      const qs = new URLSearchParams();
      if (limit) qs.set('limit', String(limit));
      if (before) qs.set('before', String(before));
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return request(`/chat/conversations/${id}${suffix}`, { forceRefresh: true });
    },
    sendMessage: (convId, text, clientMessageId = null) =>
      request(`/chat/conversations/${convId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          text,
          ...(clientMessageId ? { clientMessageId } : {}),
        }),
      }),
    markAsRead: (convId) =>
      request(`/chat/conversations/${convId}/read`, {
        method: 'PATCH',
      }),
  },

  // ── Maps (Google Routes via the rider backend; the server key never reaches the app) ──
  maps: {
    route: (origin, destination, { signal } = {}) =>
      request(
        `/maps/route?origin=${encodeURIComponent(`${origin.latitude},${origin.longitude}`)}&destination=${encodeURIComponent(
          `${destination.latitude},${destination.longitude}`
        )}`,
        { forceRefresh: true, signal, timeout: 12000 }
      ),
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

