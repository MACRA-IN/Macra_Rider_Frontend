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
    pathname === '/chat';

  // Only apply bottom tab bar spacing (72px) on main tab screens where the floating tab bar exists and no fixed footer is present
  const showTabBarPadding = hasTabBar !== undefined ? hasTabBar : (!isStandalone && !footer);

  // On tablet/desktop web, center the workspace cleanly with a fluid max-width instead of a fixed phone frame.
  const isTabletOrDesktop = width >= 768 && Platform.OS === 'web';
  const edges = isStandalone ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right'];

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
    <SafeAreaView style={[styles.safeArea, style]} edges={edges}>
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.outerShell, isTabletOrDesktop && styles.desktopOuterShell]}>
          <View style={[styles.deviceFrame, isTabletOrDesktop && styles.desktopDeviceFrame]}>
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
    ...(Platform.OS === 'web' ? { height: '100dvh', maxHeight: '100dvh', overflow: 'hidden' } : {}),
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
  },
  deviceFrame: {
    flex: 1,
    width: '100%',
    maxWidth: '100%',
    alignSelf: 'center',
    backgroundColor: Palette.canvas,
    minHeight: 0,
    overflow: 'hidden',
  },
  desktopDeviceFrame: {
    width: '100%',
    maxWidth: 760,
    height: '100%',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: Palette.line,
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
    paddingBottom: 108, // Space for floating bottom tab bar on main tab screens
  },
  staticContent: {
    flex: 1,
    width: '100%',
    minHeight: 0,
    overflow: 'hidden',
  },
});
