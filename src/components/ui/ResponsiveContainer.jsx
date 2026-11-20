import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePathname } from 'expo-router';

import { Palette } from '@/constants/colors';
import { Layout } from '@/constants/layout';
import { useResponsive } from '@/hooks/useResponsive';

export function ResponsiveContainer({
  children,
  header,
  footer,
  scrollable = false,
  hasTabBar,
  style,
  contentContainerStyle,
}) {
  const { width } = useResponsive();
  let pathname = '';
  try {
    pathname = usePathname();
  } catch (e) {}

  const isStandalone =
    pathname === '/splash' ||
    pathname === '/login' ||
    pathname === '/otp' ||
    pathname === '/notifications' ||
    pathname === '/order-details' ||
    pathname === '/kitchen-pickup' ||
    pathname === '/chat' ||
    pathname === '/tracking';

  // Only apply bottom tab bar spacing (72px) on main tab screens where the floating tab bar exists and no fixed footer is present
  const showTabBarPadding = hasTabBar !== undefined ? hasTabBar : (!isStandalone && !footer);

  // Only apply desktop phone-frame styling when viewing on genuine desktop screens (> 500px)
  const isLargeScreen = width > 500 && Platform.OS === 'web';

  const body = scrollable ? (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={[
        styles.scrollContent,
        showTabBarPadding && styles.tabBarPadding,
        contentContainerStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.staticContent, contentContainerStyle]}>{children}</View>
  );

  return (
    <SafeAreaView style={[styles.safeArea, style]} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.outerShell, isLargeScreen && styles.desktopOuterShell]}>
          <View style={[styles.deviceFrame, isLargeScreen && styles.desktopDeviceFrame]}>
            {header}
            {body}
            {footer}
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    width: '100%',
    backgroundColor: Palette.canvas,
    ...(Platform.OS === 'web' ? { height: '100vh', maxHeight: '100vh', overflow: 'hidden' } : {}),
  },
  keyboardAvoid: {
    flex: 1,
    width: '100%',
    minHeight: 0,
  },
  outerShell: {
    flex: 1,
    width: '100%',
    backgroundColor: Palette.canvas,
    minHeight: 0,
  },
  desktopOuterShell: {
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    alignSelf: 'center',
    backgroundColor: Palette.canvas,
    minHeight: 0,
    overflow: 'hidden',
  },
  desktopDeviceFrame: {
    height: '100%',
    maxHeight: 920,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Palette.line,
    shadowColor: '#17191C',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
  },
  scrollView: {
    flex: 1,
    width: '100%',
    minHeight: 0,
    ...(Platform.OS === 'web' ? { overscrollBehavior: 'contain' } : {}),
  },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
  },
  tabBarPadding: {
    paddingBottom: 72, // Space for bottom tab bar on main tab screens only
  },
  staticContent: {
    flex: 1,
    width: '100%',
    minHeight: 0,
    overflow: 'hidden',
  },
});
