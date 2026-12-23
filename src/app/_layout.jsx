import { Slot, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import AppTabs from '@/components/app-tabs';
import { PwaManager } from '@/components/pwa/PwaManager';
import { Icon } from '@/components/ui';
import { Palette } from '@/constants/colors';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { LocationService } from '@/services/locationService';
import { NotificationService } from '@/services/notificationService';
import { NotificationsService } from '@/services/notificationsService';
import { subscribeRiderSocket } from '@/services/socketClient';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isAuthenticated, isHydrated } = useAuth();
  const [chatBanner, setChatBanner] = useState(null);
  const bannerTimerRef = useRef(null);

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

    const unsubChat = subscribeRiderSocket('chat:message', (evt) => {
      if (!evt?.message) return;
      const fromCustomer =
        evt.message.sender !== 'rider' &&
        String(evt.message.senderType || '').toUpperCase() !== 'RAIDER';
      if (!fromCustomer) return;

      const senderLabel = evt.customerName || 'Customer';
      const msgText = String(evt.message.text || 'New message');
      const orderRef = evt.orderNumber || evt.orderId || '';
      const dedupeKey = evt.message.id || evt.message.clientMessageId || `${evt.orderId || 'ord'}:${msgText}`;

      NotificationService.notifyCustomerMessage(senderLabel, msgText, orderRef, dedupeKey).catch(() => {});
      NotificationsService.getNotifications().catch(() => {});

      if (pathname !== '/chat') {
        setChatBanner({
          title: `Message from ${senderLabel}`,
          body: orderRef ? `${msgText} · ${orderRef}` : msgText,
          orderId: evt.orderId || null,
        });
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = setTimeout(() => setChatBanner(null), 5000);
      }
    });

    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const handlePageShow = (e) => {
        if (e.persisted) {
          LocationService.startTracking().catch(() => {});
        }
      };
      window.addEventListener('pageshow', handlePageShow);
      return () => {
        unsubChat();
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        if (typeof window.removeEventListener === 'function') {
          window.removeEventListener('pageshow', handlePageShow);
        }
      };
    }
    return () => {
      unsubChat();
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, [isHydrated, isAuthenticated, pathname]);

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
      {chatBanner ? (
        <Pressable
          onPress={() => {
            const targetOrderId = chatBanner.orderId;
            setChatBanner(null);
            if (targetOrderId) {
              router.push({ pathname: '/chat', params: { orderId: targetOrderId } });
            } else {
              router.push('/chat');
            }
          }}
          style={[bannerStyles.wrap, { top: Math.max(insets.top + 8, 12) }]}>
          <Icon name="chat" size={16} color={Palette.white} />
          <View style={{ flex: 1 }}>
            <Text style={bannerStyles.title} numberOfLines={1}>{chatBanner.title}</Text>
            <Text style={bannerStyles.body} numberOfLines={2}>{chatBanner.body}</Text>
          </View>
          <Icon name="chevron-right" size={16} color={Palette.white} />
        </Pressable>
      ) : null}
      <Slot />
      {isAuthenticated && !isStandaloneScreen && <AppTabs />}
    </View>
  );
}

const bannerStyles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Palette.actionPressed,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 6,
  },
  title: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  body: { color: '#FFE4F0', fontSize: 12, marginTop: 1 },
});

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
      <PwaManager appName="Macra Rider" />
    </AuthProvider>
  );
}

