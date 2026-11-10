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

import { Badge, Button, Icon, ResponsiveContainer } from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';

export function DeliverySuccessView({
  assignment,
  successCelebration,
}) {
  const router = useRouter();
  const deliveredOrder = successCelebration?.deliveredOrder;

  // Single calm entrance animations that settle
  const checkScale = useRef(new Animated.Value(0)).current;
  const contentFade = useRef(new Animated.Value(0)).current;
  const contentTranslateY = useRef(new Animated.Value(12)).current;
  const redirectProgress = useRef(new Animated.Value(0)).current;

  const handleRedirectNow = () => {
    router.replace('/');
  };

  useEffect(() => {
    const useNative = Platform.OS !== 'web';

    // 1. Tick mark calm entrance
    Animated.spring(checkScale, {
      toValue: 1,
      friction: 7,
      tension: 50,
      useNativeDriver: useNative,
    }).start();

    // 2. Staggered fade & slide up for content
    Animated.parallel([
      Animated.timing(contentFade, {
        toValue: 1,
        duration: 300,
        delay: 100,
        useNativeDriver: useNative,
      }),
      Animated.timing(contentTranslateY, {
        toValue: 0,
        duration: 300,
        delay: 100,
        useNativeDriver: useNative,
      }),
    ]).start();

    // 3. Smooth timer bar leading to auto-redirect
    Animated.timing(redirectProgress, {
      toValue: 1,
      duration: 2200,
      useNativeDriver: false,
    }).start();

    // 4. Auto-redirect timer
    const timer = setTimeout(() => {
      handleRedirectNow();
    }, 2400);

    return () => clearTimeout(timer);
  }, []);

  return (
    <ResponsiveContainer style={styles.container}>
      <Pressable
        onPress={handleRedirectNow}
        style={styles.screenInner}
        accessibilityRole="button"
        accessibilityLabel="Redirect to home">
        {/* Top Status Header */}
        <View style={styles.topBar}>
          <Badge label="Verified handover" variant="accepted" size="sm" dot />
        </View>

        {/* Center of Screen: Settled Checkmark + Order Delivered Successfully */}
        <View style={styles.centerSection}>
          <Animated.View
            style={[
              styles.tickCircle,
              {
                transform: [{ scale: checkScale }],
              },
            ]}>
            <Icon name="check" size={32} color={Palette.emerald700} />
          </Animated.View>

          {/* Staggered Animated Success Text */}
          <Animated.View
            style={[
              styles.messageBlock,
              {
                opacity: contentFade,
                transform: [{ translateY: contentTranslateY }],
              },
            ]}>
            <Text style={[styles.headlineTitle, Typography.h1]}>Delivery confirmed</Text>
            <Text style={[styles.deliveredSubtitle, Typography.body]}>
              {deliveredOrder?.orderNumber ? (
                <Text style={styles.boldOrderNum}>{deliveredOrder.orderNumber} </Text>
              ) : null}
              handed over to {deliveredOrder?.customer?.name || 'customer'}.
            </Text>

            {/* Auto-redirect indicator */}
            <View style={styles.redirectCard}>
              <View style={styles.redirectHeaderRow}>
                <View style={styles.pulseDot} />
                <Text style={styles.redirectText}>Returning to shift console...</Text>
              </View>
              <View style={styles.progressTrack}>
                <Animated.View
                  style={[
                    styles.progressFill,
                    {
                      width: redirectProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0%', '100%'],
                      }),
                    },
                  ]}
                />
              </View>
              <Text style={styles.tapHelper}>Tap anywhere to continue immediately</Text>
            </View>
          </Animated.View>
        </View>

        {/* Bottom spacer */}
        <View style={styles.bottomSpacer} />
      </Pressable>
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
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.xl,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topBar: {
    width: '100%',
    alignItems: 'flex-start',
  },
  centerSection: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 380,
  },
  tickCircle: {
    width: 64,
    height: 64,
    borderRadius: Radius.full,
    backgroundColor: Palette.emerald50,
    borderWidth: 1.5,
    borderColor: Palette.emerald200,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  messageBlock: {
    alignItems: 'center',
    width: '100%',
  },
  headlineTitle: {
    color: Palette.ink,
    textAlign: 'center',
    marginBottom: 6,
  },
  deliveredSubtitle: {
    color: Palette.muted,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  boldOrderNum: {
    fontWeight: '600',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
  },
  redirectCard: {
    width: '100%',
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    alignItems: 'center',
  },
  redirectHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.emerald600,
  },
  redirectText: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.inkSecondary,
  },
  progressTrack: {
    width: '100%',
    height: 3,
    backgroundColor: Palette.slate100,
    borderRadius: 1.5,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Palette.emerald600,
  },
  tapHelper: {
    fontSize: 11,
    color: Palette.muted,
  },
  bottomSpacer: {
    height: 40,
  },
});
