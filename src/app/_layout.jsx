import { Slot, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect } from 'react';
import { Platform, View } from 'react-native';

import AppTabs from '@/components/app-tabs';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { LocationService } from '@/services/locationService';
import { NotificationService } from '@/services/notificationService';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isHydrated } = useAuth();

  const isStandaloneScreen =
    pathname === '/splash' ||
    pathname === '/login' ||
    pathname === '/otp' ||
    pathname === '/notifications' ||
    pathname === '/order-details' ||
    pathname === '/kitchen-pickup' ||
    pathname === '/chat';

  const isPublicAuthRoute =
    pathname === '/splash' || pathname === '/login' || pathname === '/otp';

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});

    // Inject web input outline/autofill reset
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const styleId = 'macra-rider-input-reset';
      if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
          input, textarea, select {
            outline: none !important;
          }
          input:focus, textarea:focus, select:focus,
          input:focus-visible, textarea:focus-visible, select:focus-visible {
            outline: none !important;
            box-shadow: none !important;
          }
          input:-webkit-autofill,
          input:-webkit-autofill:hover,
          input:-webkit-autofill:focus {
            -webkit-box-shadow: 0 0 0 1000px #FFFFFF inset !important;
            box-shadow: 0 0 0 1000px #FFFFFF inset !important;
            -webkit-text-fill-color: inherit !important;
            transition: background-color 5000s ease-in-out 0s;
          }
        `;
        document.head.appendChild(style);
      }
    }
  }, []);

  // Only start location tracking and push notifications after authentication succeeds
  useEffect(() => {
    if (!isHydrated) return undefined;
    if (!isAuthenticated) {
      LocationService.stopTracking?.();
      return undefined;
    }
    LocationService.startTracking().catch(() => {});
    NotificationService.init().catch(() => {});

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
    return undefined;
  }, [isHydrated, isAuthenticated]);

  // Safe navigation guard in useEffect so child screens (like OTP) never get abruptly unmounted
  useEffect(() => {
    if (!isHydrated) return;
    if (!isAuthenticated) {
      if (!isPublicAuthRoute) {
        router.replace('/splash');
      }
    } else if (pathname === '/splash' || pathname === '/login') {
      router.replace('/');
    }
  }, [isHydrated, isAuthenticated, isPublicAuthRoute, pathname, router]);

  if (!isHydrated) return null;
  if (!isAuthenticated && !isPublicAuthRoute) return null;

  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <Slot />
      {isAuthenticated && !isStandaloneScreen && <AppTabs />}
    </View>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

