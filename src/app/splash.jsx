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
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Button, ResponsiveContainer } from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Shadows } from '@/constants/shadows';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { useAuth } from '@/context/AuthContext';

export default function SplashScreen() {
  const router = useRouter();
  const { isAuthenticated, markSplashSeen } = useAuth();

  const scooterTranslateX = useRef(new Animated.Value(-30)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const useNative = Platform.OS !== 'web';

    // 1. Fade-in & drive-in entrance
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 700,
        useNativeDriver: useNative,
      }),
      Animated.spring(scooterTranslateX, {
        toValue: 0,
        friction: 6,
        tension: 40,
        useNativeDriver: useNative,
      }),
    ]).start();

    // 2. Idle floating motion for scooter
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -4,
          duration: 1200,
          useNativeDriver: useNative,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1200,
          useNativeDriver: useNative,
        }),
      ])
    );
    floatLoop.start();
    return () => {
      floatLoop.stop();
    };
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
        {/* Top Header Wordmark from Figma Image 2 */}
        <View style={styles.brandHeader}>
          <View style={styles.brandRow}>
            <Text style={styles.macraText}>macra</Text>
            <View style={styles.leafDot} />
          </View>
          <Text style={styles.riderText}>Rider</Text>
        </View>

        {/* Center Illustration Frame matching Figma Image 2 */}
        <View style={styles.illustrationCard}>
          {/* Skyline Silhouette Backdrop */}
          <View style={styles.skylineBackdrop}>
            <View style={[styles.building, { height: 110, width: 44, left: 18 }]} />
            <View style={[styles.building, { height: 150, width: 62, left: 66 }]} />
            <View style={[styles.building, { height: 130, width: 56, left: 134 }]} />
            <View style={[styles.building, { height: 160, width: 68, left: 196 }]} />
            <View style={[styles.building, { height: 95, width: 48, left: 270 }]} />
          </View>

          {/* Animated Courier on Scooter */}
          <Animated.View
            style={[
              styles.scooterWrapper,
              {
                transform: [
                  { translateX: scooterTranslateX },
                  { translateY: floatAnim },
                ],
              },
            ]}>
            {Platform.OS === 'web' ? (
              <ScooterSvg />
            ) : (
              <ScooterSvg />
            )}
          </Animated.View>

          {/* Road / Ground Track */}
          <View style={styles.roadTrack} />
        </View>

        {/* Tagline from Figma Image 2 */}
        <Animated.View style={[styles.textBlock, { opacity: fadeAnim }]}>
          <Text style={styles.taglineDelivering}>Delivering</Text>
          <Text style={styles.taglineHomes}>Macra to Homes</Text>

          {/* Carousel Pagination Dots from Figma Image 2 */}
          <View style={styles.paginationRow}>
            <View style={[styles.pageDot, styles.pageDotActive]} />
            <View style={styles.pageDot} />
            <View style={styles.pageDot} />
          </View>
        </Animated.View>

        {/* Primary Call to Action */}
        <View style={styles.ctaRow}>
          <Button
            title="Get Started"
            size="lg"
            fullWidth
            onPress={handleContinue}
          />
        </View>
      </View>
    </ResponsiveContainer>
  );
}

function ScooterSvg() {
  if (Platform.OS === 'web') {
    return (
      <svg
        width="250"
        height="170"
        viewBox="0 0 250 170"
        fill="none"
        style={{ maxWidth: '100%', height: 'auto', display: 'block' }}>
        {/* Rider Helmet */}
        <circle cx="118" cy="46" r="16" fill="#FF2B85" />
        {/* Face & Ear */}
        <circle cx="120" cy="52" r="9" fill="#D3A78C" />
        <path d="M106 44h22a14 14 0 0 1 14 14v2h-36z" fill="#E61A72" />

        {/* Rider Torso & Arms */}
        <path d="M104 62l22-2 36 28-9 8-32-20-8 26-16-4 7-36z" fill="#FF2B85" />
        {/* Rider Legs */}
        <path d="M110 98l18 26 22 2v8h-30l-16-30 6-6z" fill="#17191C" />

        {/* Scooter Handlebar */}
        <rect x="148" y="78" width="30" height="5" rx="2" fill="#17191C" />

        {/* Macra delivery bag on back */}
        <rect x="22" y="66" width="50" height="48" rx="8" fill="#FF2B85" />
        {/* "M" Monogram on Bag */}
        <path d="M37 98V80l10 11 10-11v18" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* Scooter Body / Chassis */}
        <path d="M46 112c0-14 14-24 30-24l30 2 24 16 38-34 18 36-14 36h-84c-18 0-42-12-42-32z" fill="#FF2B85" />
        {/* Scooter Front Shield */}
        <path d="M168 84l22 42h-18l-18-42z" fill="#E61A72" />

        {/* Rear Wheel */}
        <circle cx="52" cy="138" r="20" fill="#17191C" />
        <circle cx="52" cy="138" r="11" fill="#FFFFFF" />
        <circle cx="52" cy="138" r="4" fill="#FF2B85" />

        {/* Front Wheel */}
        <circle cx="198" cy="138" r="20" fill="#17191C" />
        <circle cx="198" cy="138" r="11" fill="#FFFFFF" />
        <circle cx="198" cy="138" r="4" fill="#FF2B85" />
      </svg>
    );
  }

  // Native mobile (Android / iOS): Pixel-perfect vector pink Macra delivery bike matching web
  return (
    <Svg
      width={250}
      height={170}
      viewBox="0 0 250 170"
      fill="none">
      {/* Rider Helmet */}
      <Circle cx="118" cy="46" r="16" fill="#FF2B85" />
      {/* Face & Ear */}
      <Circle cx="120" cy="52" r="9" fill="#D3A78C" />
      <Path d="M106 44h22a14 14 0 0 1 14 14v2h-36z" fill="#E61A72" />

      {/* Rider Torso & Arms */}
      <Path d="M104 62l22-2 36 28-9 8-32-20-8 26-16-4 7-36z" fill="#FF2B85" />
      {/* Rider Legs */}
      <Path d="M110 98l18 26 22 2v8h-30l-16-30 6-6z" fill="#17191C" />

      {/* Scooter Handlebar */}
      <Rect x="148" y="78" width="30" height="5" rx="2" fill="#17191C" />

      {/* Macra delivery bag on back */}
      <Rect x="22" y="66" width="50" height="48" rx="8" fill="#FF2B85" />
      {/* "M" Monogram on Bag */}
      <Path d="M37 98V80l10 11 10-11v18" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

      {/* Scooter Body / Chassis */}
      <Path d="M46 112c0-14 14-24 30-24l30 2 24 16 38-34 18 36-14 36h-84c-18 0-42-12-42-32z" fill="#FF2B85" />
      {/* Scooter Front Shield */}
      <Path d="M168 84l22 42h-18l-18-42z" fill="#E61A72" />

      {/* Rear Wheel */}
      <Circle cx="52" cy="138" r="20" fill="#17191C" />
      <Circle cx="52" cy="138" r="11" fill="#FFFFFF" />
      <Circle cx="52" cy="138" r="4" fill="#FF2B85" />

      {/* Front Wheel */}
      <Circle cx="198" cy="138" r="20" fill="#17191C" />
      <Circle cx="198" cy="138" r="11" fill="#FFFFFF" />
      <Circle cx="198" cy="138" r="4" fill="#FF2B85" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Palette.canvas,
    flex: 1,
    width: '100%',
  },
  screenInner: {
    flex: 1,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: 36,
    paddingBottom: 28,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandHeader: {
    width: '100%',
    alignItems: 'center',
    marginTop: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  macraText: {
    fontSize: 42,
    fontWeight: '900',
    color: '#FF2B85',
    letterSpacing: -1,
  },
  leafDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FF2B85',
    position: 'absolute',
    top: 4,
    right: -10,
  },
  riderText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#17191C',
    marginTop: -2,
    letterSpacing: 0.2,
  },
  illustrationCard: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    height: 240,
    backgroundColor: '#FFF0F7',
    borderRadius: Radius.xl,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#FFCAE4',
    marginVertical: Spacing.lg,
  },
  skylineBackdrop: {
    position: 'absolute',
    bottom: 30,
    left: 0,
    right: 0,
    height: 170,
  },
  building: {
    position: 'absolute',
    bottom: 0,
    backgroundColor: '#FFE0EE',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  scooterWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
    marginTop: 10,
    width: '100%',
  },
  roadTrack: {
    position: 'absolute',
    bottom: 18,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#FFCAE4',
  },
  textBlock: {
    width: '100%',
    alignItems: 'center',
    marginVertical: Spacing.sm,
  },
  taglineDelivering: {
    fontSize: 28,
    fontWeight: '800',
    color: Palette.ink,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  taglineHomes: {
    fontSize: 28,
    fontWeight: '800',
    color: Palette.ink,
    textAlign: 'center',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  paginationRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
    alignItems: 'center',
  },
  pageDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FFCAE4',
  },
  pageDotActive: {
    width: 18,
    backgroundColor: Palette.primary,
    borderRadius: 4,
  },
  ctaRow: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    marginTop: Spacing.sm,
  },
});
