import * as Network from 'expo-network';
import { Platform } from 'react-native';

/**
 * Real-time Network & Connectivity Service
 * Tracks Ethernet, Wi-Fi, Cellular, and offline states across iOS, Android, and Web.
 */

let listeners = new Set();
let currentNetworkState = {
  isConnected: true,
  isInternetReachable: true,
  type: 'WIFI', // 'WIFI' | 'CELLULAR' | 'ETHERNET' | 'NONE' | 'UNKNOWN'
  details: 'Connected',
};

async function checkNetwork() {
  try {
    if (Platform.OS === 'web') {
      const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
      let connType = 'INTERNET';

      if (typeof navigator !== 'undefined' && navigator.connection) {
        const conn = navigator.connection;
        if (conn.type) {
          connType = String(conn.type).toUpperCase();
        } else if (conn.effectiveType) {
          connType = String(conn.effectiveType).toUpperCase();
        }
      }

      currentNetworkState = {
        isConnected: isOnline,
        isInternetReachable: isOnline,
        type: isOnline ? connType : 'NONE',
        details: isOnline ? (connType === 'ETHERNET' ? 'Ethernet High-Speed' : 'Active Internet') : 'Offline',
      };
    } else {
      const state = await Network.getNetworkStateAsync();
      let typeLabel = 'UNKNOWN';
      if (state.type === Network.NetworkStateType.WIFI) typeLabel = 'WIFI';
      else if (state.type === Network.NetworkStateType.CELLULAR) typeLabel = 'CELLULAR';
      else if (state.type === Network.NetworkStateType.ETHERNET) typeLabel = 'ETHERNET';
      else if (state.type === Network.NetworkStateType.NONE) typeLabel = 'NONE';

      currentNetworkState = {
        isConnected: !!state.isConnected,
        isInternetReachable: state.isInternetReachable !== false,
        type: typeLabel,
        details: state.isConnected ? `${typeLabel} Connected` : 'No Internet Connection',
      };
    }
  } catch {
    currentNetworkState = {
      isConnected: true,
      isInternetReachable: true,
      type: 'INTERNET',
      details: 'Connected',
    };
  }

  notifyListeners();
  return currentNetworkState;
}

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener(currentNetworkState);
    } catch (err) {
      console.warn('Network listener error:', err);
    }
  });
}

// Set up listeners (Web only)
if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('online', () => {
    checkNetwork();
  });
  window.addEventListener('offline', () => {
    checkNetwork();
  });
  if (typeof navigator !== 'undefined' && navigator.connection && typeof navigator.connection.addEventListener === 'function') {
    navigator.connection.addEventListener('change', () => {
      checkNetwork();
    });
  }
}

// Periodic polling fallback
setInterval(() => {
  checkNetwork();
}, 10000);

// Initial check
checkNetwork();

export const NetworkService = {
  async getState() {
    return checkNetwork();
  },

  getCurrentState() {
    return currentNetworkState;
  },

  subscribe(callback) {
    listeners.add(callback);
    callback(currentNetworkState);
    return () => {
      listeners.delete(callback);
    };
  },
};

