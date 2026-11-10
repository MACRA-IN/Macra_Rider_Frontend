import { useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, ResponsiveContainer } from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';

export default function SplashScreen() {
  const router = useRouter();
  const { isAuthenticated, markSplashSeen } = useAuth();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    const useNative = Platform.OS !== 'web';

    // Calm single entrance
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: useNative,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: useNative,
      }),
    ]).start();
  }, []);

  const handleContinue = () => {
    markSplashSeen();
    if (isAuthenticated) {
      router.replace('/');
    } else {
      router.replace('/login');
    }
  };

  return (
    <ResponsiveContainer style={styles.container}>
      <View style={styles.screenInner}>
        {/* Brand Wordmark */}
        <View style={styles.brandHeader}>
          <View style={styles.brandRow}>
            <Text style={styles.brandTitle}>macra</Text>
            <View style={styles.brandDot} />
          </View>
          <Text style={styles.brandSubtitle}>Rider Console</Text>
        </View>

        {/* Dispatch Visual Card */}
        <Animated.View
          style={[
            styles.visualCard,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}>
          {/* Subtle grid backdrop */}
          <View style={styles.gridContainer}>
            <View style={styles.gridLineHorizontal1} />
            <View style={styles.gridLineHorizontal2} />
            <View style={styles.gridLineVertical1} />
            <View style={styles.gridLineVertical2} />
          </View>

          {/* Logistics route node graphic */}
          <View style={styles.routeGraphic}>
            <View style={styles.hubNode}>
              <View style={styles.hubInner} />
            </View>
            <View style={styles.routePath} />
            <View style={styles.stopNode}>
              <Text style={styles.stopText}>1</Text>
            </View>
            <View style={styles.routePathDashed} />
            <View style={[styles.stopNode, styles.stopNodeSecondary]}>
              <Text style={styles.stopTextSecondary}>2</Text>
            </View>
          </View>

          {/* Dispatch Badge */}
          <View style={styles.dispatchPill}>
            <View style={styles.liveDot} />
            <Text style={styles.dispatchPillText}>Dispatch network active · Madhapur</Text>
          </View>
        </Animated.View>

        {/* Text Block */}
        <View style={styles.textBlock}>
          <Text style={[styles.taglinePrimary, Typography.h1]}>
            Delivering hot meals to homes
          </Text>
          <Text style={[styles.taglineSub, Typography.body]}>
            Batched pickups, turn-by-turn routing, and instant verification for Macra delivery partners.
          </Text>
        </View>

        {/* Primary CTA */}
        <View style={styles.ctaRow}>
          <Button
            title="Get started"
            onPress={handleContinue}
            size="lg"
            fullWidth
          />
        </View>
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Palette.canvas,
    flex: 1,
  },
  screenInner: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: 36,
    paddingBottom: 28,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandHeader: {
    alignItems: 'center',
    marginTop: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  brandTitle: {
    fontSize: 34,
    fontWeight: '600',
    color: Palette.ink,
    letterSpacing: -0.6,
  },
  brandDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Palette.accent,
    position: 'absolute',
    top: 6,
    right: -10,
  },
  brandSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: Palette.muted,
    marginTop: 2,
    letterSpacing: 0.2,
  },
  visualCard: {
    width: '100%',
    height: 220,
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: Palette.line,
    marginVertical: Spacing.lg,
  },
  gridContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gridLineHorizontal1: {
    position: 'absolute',
    top: '33%',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: Palette.slate100,
  },
  gridLineHorizontal2: {
    position: 'absolute',
    top: '66%',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: Palette.slate100,
  },
  gridLineVertical1: {
    position: 'absolute',
    left: '33%',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: Palette.slate100,
  },
  gridLineVertical2: {
    position: 'absolute',
    left: '66%',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: Palette.slate100,
  },
  routeGraphic: {
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 2,
    marginBottom: 20,
  },
  hubNode: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Palette.slate900,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Palette.white,
  },
  routePath: {
    width: 48,
    height: 2,
    backgroundColor: Palette.slate900,
  },
  stopNode: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopText: {
    color: Palette.white,
    fontSize: 12,
    fontWeight: '600',
  },
  routePathDashed: {
    width: 48,
    height: 2,
    backgroundColor: Palette.slate300,
  },
  stopNodeSecondary: {
    backgroundColor: Palette.white,
    borderWidth: 1.5,
    borderColor: Palette.slate400,
  },
  stopTextSecondary: {
    color: Palette.slate700,
    fontSize: 12,
    fontWeight: '600',
  },
  dispatchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.slate50,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 5,
    position: 'absolute',
    bottom: 16,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.emerald600,
  },
  dispatchPillText: {
    fontSize: 12,
    color: Palette.inkSecondary,
    fontWeight: '500',
  },
  textBlock: {
    alignItems: 'center',
    marginVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  taglinePrimary: {
    color: Palette.ink,
    textAlign: 'center',
    marginBottom: 8,
  },
  taglineSub: {
    color: Palette.muted,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 320,
  },
  ctaRow: {
    width: '100%',
    marginTop: Spacing.sm,
  },
});
