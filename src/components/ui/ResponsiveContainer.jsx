import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette } from '@/constants/colors';
import { Layout } from '@/constants/layout';
import { useResponsive } from '@/hooks/useResponsive';

export function ResponsiveContainer({
  children,
  header,
  footer,
  scrollable = false,
  style,
  contentContainerStyle,
}) {
  const { isDesktop, isTablet } = useResponsive();
  const isLargeScreen = (isDesktop || isTablet) && Platform.OS === 'web';

  const body = scrollable ? (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={[styles.scrollContent, contentContainerStyle]}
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
    backgroundColor: Palette.canvas,
  },
  keyboardAvoid: {
    flex: 1,
  },
  outerShell: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    backgroundColor: Palette.canvas,
  },
  desktopOuterShell: {
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
  },
  deviceFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    backgroundColor: Palette.canvas,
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
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 72, // Space for bottom tab bar
  },
  staticContent: {
    flex: 1,
  },
});
