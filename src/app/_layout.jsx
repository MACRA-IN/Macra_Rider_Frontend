import { Slot, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect } from 'react';

import AppTabs from '@/components/app-tabs';
import { AuthProvider, useAuth } from '@/context/AuthContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const pathname = usePathname();
  const router = useRouter();
  const { hasSeenSplash } = useAuth();

  const isStandaloneScreen =
    pathname === '/splash' ||
    pathname === '/login' ||
    pathname === '/otp' ||
    pathname === '/notifications' ||
    pathname === '/order-details' ||
    pathname === '/kitchen-pickup' ||
    pathname === '/chat';

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return isStandaloneScreen ? <Slot /> : <AppTabs />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

