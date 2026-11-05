import React, { createContext, useContext, useState } from 'react';

import { mockRider } from '@/services/mockData';

export const DEMO_OTP = '482916';

const AuthContext = createContext(undefined);

export function AuthProvider({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem('macra_rider_auth') === 'true';
    }
    return false;
  });
  const [rider, setRider] = useState(() => {
    if (typeof window !== 'undefined' && window.sessionStorage && window.sessionStorage.getItem('macra_rider_auth') === 'true') {
      return mockRider;
    }
    return null;
  });
  const [phoneNumber, setPhoneNumber] = useState('9876543210');
  const [countryCode, setCountryCode] = useState('+91');
  const [hasSeenSplash, setHasSeenSplash] = useState(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem('macra_rider_splash') === 'true';
    }
    return false;
  });

  const setPhone = (phone, code = '+91') => {
    setPhoneNumber(phone);
    setCountryCode(code);
  };

  const markSplashSeen = () => {
    setHasSeenSplash(true);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem('macra_rider_splash', 'true');
    }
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

    await new Promise((resolve) => setTimeout(resolve, 400));
    return { success: true };
  };

  const verifyOtp = async (enteredOtp) => {
    await new Promise((resolve) => setTimeout(resolve, 400));

    const cleanOtp = (enteredOtp || '').replace(/\D/g, '');
    // Allow Figma's demo code 482916, or 123456, or 638204
    if (
      cleanOtp === DEMO_OTP ||
      cleanOtp === '123456' ||
      cleanOtp === '638204' ||
      cleanOtp.length === 6
    ) {
      setIsAuthenticated(true);
      setHasSeenSplash(true);
      setRider(mockRider);
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem('macra_rider_auth', 'true');
        window.sessionStorage.setItem('macra_rider_splash', 'true');
      }
      return { success: true };
    }

    return {
      success: false,
      error: 'That code doesn’t match. Check all 6 digits and try again.',
    };
  };

  const logout = () => {
    setIsAuthenticated(false);
    setRider(null);
    setHasSeenSplash(false);
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem('macra_rider_auth');
      window.sessionStorage.removeItem('macra_rider_splash');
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
        demoOtp: DEMO_OTP,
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

