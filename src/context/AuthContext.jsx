import React, { createContext, useContext, useEffect, useState } from 'react';

import { ApiClient, setAuthToken, getAuthToken } from '@/services/apiClient';
import { OrdersService } from '@/services/ordersService';

const SESSION_STORAGE_KEY = 'macra_rider_auth_session_v1';

const getInitialSession = () => {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const data = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        // A session is only valid with a real server token.
        if (parsed && parsed.isAuthenticated && getAuthToken()) {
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

  const [isAuthenticated, setIsAuthenticated] = useState(!!initial?.isAuthenticated);
  const [rider, setRider] = useState(initial?.rider || null);
  const [phoneNumber, setPhoneNumber] = useState(initial?.phoneNumber || '');
  const [countryCode, setCountryCode] = useState(initial?.countryCode || '+91');
  const [hasSeenSplash, setHasSeenSplash] = useState(!!initial?.hasSeenSplash);

  const saveSession = (authData) => {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        if (authData) {
          window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(authData));
        } else {
          window.localStorage.removeItem(SESSION_STORAGE_KEY);
        }
      } catch (e) {}
    }
  };

  // Refresh the rider profile from the server on start; an expired token ends the session.
  useEffect(() => {
    if (!initial?.isAuthenticated) return;
    ApiClient.raiders
      .getMe()
      .then((me) => {
        if (me) {
          setRider(me);
          saveSession({ ...initial, rider: me });
        }
      })
      .catch((err) => {
        if (err?.status === 401) logout();
      });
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
    try {
      ApiClient.auth.logout();
    } catch {
      // Ignore
    }
    setAuthToken(null);
    setIsAuthenticated(false);
    setRider(null);
    setHasSeenSplash(false);
    OrdersService.clearCache();
    saveSession(null);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.clear();
      } catch (e) {}
    }
  }

  return (
    <AuthContext.Provider
      value={{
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
