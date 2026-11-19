import { Redirect, Slot, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { LocationService } from '@/services/locationService';
import { NotificationService } from '@/services/notificationService';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, hasSeenSplash } = useAuth();

  const isStandaloneScreen =
    pathname === '/splash' ||
    pathname === '/login' ||
    pathname === '/otp' ||
    pathname === '/notifications' ||
    pathname === '/order-details' ||
    pathname === '/kitchen-pickup' ||
    pathname === '/chat' ||
    pathname === '/tracking';

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});

    // Initialize real-time location and background notification services
    LocationService.startTracking().catch(() => {});
    NotificationService.init().catch(() => {});

    // Gracefully handle browser Back-Forward Cache (bfcache) restorations (Web only)
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const handlePageShow = (e) => {
        if (e.persisted) {
          LocationService.startTracking().catch(() => {});
        }
      };
      window.addEventListener('pageshow', handlePageShow);
      return () => {
        if (typeof window.removeEventListener === 'function') {
          window.removeEventListener('pageshow', handlePageShow);
        }
      };
    }
  }, []);

  // When not authenticated, always direct to the first landing page:
  if (!isAuthenticated) {
    if (pathname === '/splash' || pathname === '/login' || pathname === '/otp') {
      return <Slot />;
    }
    return <Redirect href="/splash" />;
  }

  // When authenticated, if user is on splash or login or otp, redirect to Home:
  if (pathname === '/splash' || pathname === '/login' || pathname === '/otp') {
    return <Redirect href="/" />;
  }

  return isStandaloneScreen ? <Slot /> : <AppTabs />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

