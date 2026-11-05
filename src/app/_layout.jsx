import { Redirect, Slot, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect } from 'react';

import AppTabs from '@/components/app-tabs';
import { AuthProvider, useAuth } from '@/context/AuthContext';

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
  }, []);

  // When not authenticated:
  if (!isAuthenticated) {
    if (pathname === '/splash' || pathname === '/login' || pathname === '/otp') {
      return <Slot />;
    }
    // Any other route requires landing / login first
    if (!hasSeenSplash) {
      return <Redirect href="/splash" />;
    }
    return <Redirect href="/login" />;
  }

  // When authenticated, if user is on auth screens, redirect to Home:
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

