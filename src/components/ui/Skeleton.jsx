import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, StyleSheet, View } from 'react-native';

import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';

export function Skeleton({ width = '100%', height = 16, borderRadius = Radius.md, style }) {
  const [opacity] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    let cancelled = false;
    let loop = null;
    // Respect the system "reduce motion" setting: keep a still placeholder.
    AccessibilityInfo.isReduceMotionEnabled?.()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled || reduce) return;
        loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 650,
          useNativeDriver: Platform.OS !== 'web',
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 650,
          useNativeDriver: Platform.OS !== 'web',
        }),
      ])
        );
        loop.start();
      });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [opacity]);

  return (
    <Animated.View
      style={[styles.block, { width, height, borderRadius, opacity }, style]}
    />
  );
}

export function RiderSkeleton({ variant = 'list' }) {
  if (variant === 'dashboard') {
    return (
      <View style={styles.wrap}>
        <View style={styles.card}>
          <Skeleton width="55%" height={20} />
          <Skeleton width="40%" height={12} style={{ marginTop: 8 }} />
          <Skeleton width="100%" height={42} borderRadius={12} style={{ marginTop: 14 }} />
        </View>
        <View style={styles.metricsRow}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.card, { flex: 1, alignItems: 'center' }]}>
              <Skeleton width={36} height={24} />
              <Skeleton width="70%" height={11} style={{ marginTop: 8 }} />
            </View>
          ))}
        </View>
        <RiderSkeleton variant="list" />
      </View>
    );
  }

  if (variant === 'map') {
    return (
      <View style={styles.wrap}>
        <Skeleton width="100%" height={240} borderRadius={16} />
        <View style={styles.card}>
          <Skeleton width="45%" height={18} />
          <Skeleton width="75%" height={13} style={{ marginTop: 8 }} />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Skeleton width="48%" height={44} borderRadius={10} />
            <Skeleton width="48%" height={44} borderRadius={10} />
          </View>
        </View>
      </View>
    );
  }

  if (variant === 'profile') {
    return (
      <View style={styles.wrap}>
        <View style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <Skeleton width={54} height={54} borderRadius={27} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width="60%" height={18} />
            <Skeleton width="40%" height={12} />
          </View>
        </View>
        <RiderSkeleton variant="list" />
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Skeleton width="40%" height={15} />
            <Skeleton width={68} height={22} borderRadius={11} />
          </View>
          <Skeleton width="80%" height={13} style={{ marginTop: 10 }} />
          <Skeleton width="55%" height={12} style={{ marginTop: 6 }} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  wrap: {
    padding: Spacing.lg,
    gap: 12,
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
  },
});
