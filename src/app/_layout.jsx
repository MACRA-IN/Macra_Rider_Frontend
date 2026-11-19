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

  // Safe navigation guard in useEffect so child screens (like OTP) never get abruptly unmounted
  useEffect(() => {
    if (!isAuthenticated) {
      // Unauthenticated users trying to access protected screens go to splash
      if (pathname !== '/splash' && pathname !== '/login' && pathname !== '/otp') {
        router.replace('/splash');
      }
    } else {
      // Authenticated users landing on splash or login go to Home dashboard
      if (pathname === '/splash' || pathname === '/login') {
        router.replace('/');
      }
    }
  }, [isAuthenticated, pathname]);

  // While unauthenticated, render slot for splash/login/otp or while redirecting
  if (!isAuthenticated && pathname !== '/splash' && pathname !== '/login' && pathname !== '/otp') {
    return <Slot />;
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

