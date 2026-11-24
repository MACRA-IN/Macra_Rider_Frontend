import React, { createContext, useContext, useEffect, useState } from 'react';

import { mockRider } from '@/services/mockData';
import { ApiClient, setAuthToken, getAuthToken } from '@/services/apiClient';

export const DEMO_OTP = '123456';
const SESSION_STORAGE_KEY = 'macra_rider_auth_session_v1';

const getInitialSession = () => {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const data = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (data) {
        const parsed = JSON.parse(data);
        if (parsed && parsed.isAuthenticated) {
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
  const [rider, setRider] = useState(initial?.rider || (initial?.isAuthenticated ? mockRider : null));
  const [phoneNumber, setPhoneNumber] = useState(initial?.phoneNumber || '9876543210');
  const [countryCode, setCountryCode] = useState(initial?.countryCode || '+91');
  const [hasSeenSplash, setHasSeenSplash] = useState(!!initial?.hasSeenSplash);
  const [currentOtp, setCurrentOtp] = useState('');

  useEffect(() => {
    if (initial?.isAuthenticated && !getAuthToken()) {
      setAuthToken('mock-raider-access-token-active');
    }
  }, []);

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
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Network timeout')), 2500)
      );
      const res = await Promise.race([ApiClient.auth.requestOtp(cleanDigits), timeoutPromise]);
      if (res && (res.otp || res.demoOtp)) {
        const generated = res.otp || res.demoOtp;
        setCurrentOtp(generated);
        console.log(`📱 [MACRA OTP DISPATCH] Phone: +91 ${cleanDigits} → OTP: ${generated}`);
        return { success: true, otp: generated };
      }
    } catch {
      // Offline fallback: generate random 6-digit OTP locally
      const fallbackCode = Math.floor(100000 + Math.random() * 900000).toString();
      setCurrentOtp(fallbackCode);
      console.log(`📱 [MACRA OFFLINE OTP DISPATCH] Phone: +91 ${cleanDigits} → Generated OTP: ${fallbackCode}`);
      return { success: true, otp: fallbackCode };
    }

    return { success: true };
  };

  const verifyOtp = async (enteredOtp) => {
    const cleanOtp = (enteredOtp || '').replace(/\D/g, '');

    // 1. Try backend verification with server
    try {
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Network timeout')), 2500)
      );
      const data = await Promise.race([
        ApiClient.auth.verifyOtp(phoneNumber, cleanOtp),
        timeoutPromise,
      ]);
      if (data && (data.tokens?.accessToken || data.success)) {
        const session = {
          isAuthenticated: true,
          rider: data.raider || mockRider,
          phoneNumber,
          countryCode,
          hasSeenSplash: true,
        };
        setIsAuthenticated(true);
        setHasSeenSplash(true);
        setRider(session.rider);
        saveSession(session);
        return { success: true };
      }
    } catch (err) {
      // If server explicitly rejected code, return error
      if (err?.message && err.message.includes('That code doesn’t match')) {
        return {
          success: false,
          error: 'That code doesn’t match. Check the terminal OTP and try again.',
        };
      }
    }

    // 2. Offline / local fallback check against currently generated OTP
    if (currentOtp && cleanOtp === currentOtp) {
      const session = {
        isAuthenticated: true,
        rider: mockRider,
        phoneNumber,
        countryCode,
        hasSeenSplash: true,
      };
      setIsAuthenticated(true);
      setHasSeenSplash(true);
      setRider(mockRider);
      setAuthToken('mock-raider-access-token-active');
      saveSession(session);
      return { success: true };
    }

    return {
      success: false,
      error: 'That code doesn’t match. Check the terminal OTP and try again.',
    };
  };

  const logout = () => {
    try {
      ApiClient.auth.logout();
    } catch {
      // Ignore
    }
    setAuthToken(null);
    setIsAuthenticated(false);
    setRider(null);
    setHasSeenSplash(false);
    setCurrentOtp('');
    saveSession(null);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        window.sessionStorage.clear();
      } catch (e) {}
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        rider,
        phoneNumber,
        countryCode,
        hasSeenSplash,
        currentOtp,
        demoOtp: currentOtp,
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
