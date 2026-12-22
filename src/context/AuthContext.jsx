import React, { createContext, useContext, useEffect, useState } from 'react';

import {
  ApiClient,
  hydrateAuthTokens,
  setAuthToken,
  setRefreshToken,
  getAuthToken,
  getRefreshToken,
} from '@/services/apiClient';
import { getSecureItem, setSecureItem, deleteSecureItem } from '@/services/tokenStorage';
import { OrdersService } from '@/services/ordersService';
import { LocationService } from '@/services/locationService';
import { disconnectRiderSocket } from '@/services/socketClient';

const SESSION_STORAGE_KEY = 'macra_rider_auth_session_v1';

const getInitialSession = () => {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      if (window.localStorage) window.localStorage.removeItem(SESSION_STORAGE_KEY);
      const data = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        // A session is only valid with a real server token or refresh token.
        if (parsed && parsed.isAuthenticated && (getAuthToken() || getRefreshToken())) {
          return parsed;
        }
      }
    } catch (e) {}
  }
  return null;
};

const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const initial = getInitialSession();

  const [isHydrated, setIsHydrated] = useState(typeof window !== 'undefined');
  const [isAuthenticated, setIsAuthenticated] = useState(!!initial?.isAuthenticated);
  const [rider, setRider] = useState(initial?.rider || null);
  const [phoneNumber, setPhoneNumber] = useState(initial?.phoneNumber || '');
  const [countryCode, setCountryCode] = useState(initial?.countryCode || '+91');
  const [hasSeenSplash, setHasSeenSplash] = useState(!!initial?.hasSeenSplash);

  const saveSession = (authData) => {
    if (authData) {
      setSecureItem(SESSION_STORAGE_KEY, JSON.stringify(authData)).catch(() => {});
    } else {
      deleteSecureItem(SESSION_STORAGE_KEY).catch(() => {});
    }
  };

  // Rehydrate from SecureStore (native Android/iOS) or sessionStorage (web), then refresh rider profile.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await hydrateAuthTokens();
      let restored = getInitialSession();
      if (!restored) {
        try {
          const raw = await getSecureItem(SESSION_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.isAuthenticated && (getAuthToken() || getRefreshToken())) {
              restored = parsed;
            }
          }
        } catch {}
      }
      if (cancelled) return;
      if (restored) {
        setIsAuthenticated(true);
        if (restored.rider) setRider(restored.rider);
        if (restored.phoneNumber) setPhoneNumber(restored.phoneNumber);
        if (restored.countryCode) setCountryCode(restored.countryCode);
        if (restored.hasSeenSplash) setHasSeenSplash(true);
      }
      setIsHydrated(true);

      const active = restored || initial;
      if (!active?.isAuthenticated) return;
      ApiClient.raiders
        .getMe()
        .then((me) => {
          if (me && !cancelled) {
            setRider(me);
            saveSession({ ...active, rider: me });
          }
        })
        .catch((err) => {
          if (err?.status === 401 && !cancelled) logout();
        });
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setPhone = (phone, code = '+91') => {
    setPhoneNumber(phone);
    setCountryCode(code);
  };

  const markSplashSeen = () => {
    setHasSeenSplash(true);
  };

  const sendOtp = async (phone, code = '+91') => {
    const cleanDigits = (phone || '').replace(/\D/g, '');
    if (cleanDigits.length < 10) {
      return {
        success: false,
        error: 'Please enter a valid 10-digit Indian mobile number',
      };
    }

    setPhoneNumber(cleanDigits);
    setCountryCode(code);

    try {
      await ApiClient.auth.requestOtp(cleanDigits);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err?.message || 'Could not send the OTP. Check your connection and try again.',
      };
    }
  };

  const verifyOtp = async (enteredOtp) => {
    const cleanOtp = (enteredOtp || '').replace(/\D/g, '');
    try {
      const data = await ApiClient.auth.verifyOtp(phoneNumber, cleanOtp);
      if (!data?.tokens?.accessToken) {
        return { success: false, error: 'Sign-in failed. Please request a new OTP.' };
      }
      let profile = data.raider || null;
      if (!profile) profile = await ApiClient.raiders.getMe().catch(() => null);
      const session = {
        isAuthenticated: true,
        rider: profile,
        phoneNumber,
        countryCode,
        hasSeenSplash: true,
      };
      OrdersService.clearCache();
      setIsAuthenticated(true);
      setHasSeenSplash(true);
      setRider(profile);
      saveSession(session);
      LocationService.syncNow?.(true);
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: err?.status === 400 || err?.status === 401
          ? 'That code doesn’t match. Check the SMS and try again.'
          : err?.message || 'Could not verify the OTP. Check your connection and try again.',
      };
    }
  };

  function logout() {
    const tokenSnapshot = getAuthToken();
    try {
      disconnectRiderSocket();
      LocationService.stopTracking?.();
      if (tokenSnapshot) {
        ApiClient.raiders.updateAvailability(false).catch(() => null);
      }
      ApiClient.auth.logout();
    } catch {
      // Ignore
    }
    setAuthToken(null);
    setRefreshToken(null);
    setIsAuthenticated(false);
    setRider(null);
    setHasSeenSplash(false);
    OrdersService.clearCache();
    saveSession(null);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
        window.sessionStorage.removeItem('macra_rider_token');
        window.sessionStorage.removeItem('macra_rider_refresh_token');
      } catch (e) {}
    }
  }

  return (
    <AuthContext.Provider
      value={{
        isHydrated,
        isAuthenticated,
        rider,
        phoneNumber,
        countryCode,
        hasSeenSplash,
        setPhone,
        markSplashSeen,
        sendOtp,
        verifyOtp,
        logout,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
