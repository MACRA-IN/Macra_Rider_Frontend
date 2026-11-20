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

import { ResponsiveContainer } from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Shadows } from '@/constants/shadows';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';

export function DeliverySuccessView({
  assignment,
  successCelebration,
  onContinue,
}) {
  const router = useRouter();
  const deliveredOrder = successCelebration?.deliveredOrder;
  const isBatchComplete = successCelebration?.isBatchComplete;

  const nextRemainingOrder = assignment?.orders?.find(
    (o) => o.id !== deliveredOrder?.id && o.status !== 'delivered'
  );
  const hasMoreOrders = !isBatchComplete && !!nextRemainingOrder;

  // Animations
  const checkScale = useRef(new Animated.Value(0)).current;
  const rippleScale = useRef(new Animated.Value(0.7)).current;
  const rippleOpacity = useRef(new Animated.Value(0.8)).current;
  const contentFade = useRef(new Animated.Value(0)).current;
  const contentTranslateY = useRef(new Animated.Value(20)).current;
  const redirectProgress = useRef(new Animated.Value(0)).current;

  const handleAction = () => {
    if (onContinue) {
      onContinue();
    } else if (hasMoreOrders && nextRemainingOrder) {
      router.replace({
        pathname: '/tracking',
        params: {
          assignmentId: assignment?.id || 'A-072',
          orderId: nextRemainingOrder.id,
        },
      });
    } else {
      router.replace('/');
    }
  };

  useEffect(() => {
    const useNative = Platform.OS !== 'web';

    // 1. Tick mark bouncy spring entrance
    Animated.spring(checkScale, {
      toValue: 1,
      friction: 4,
      tension: 45,
      useNativeDriver: useNative,
    }).start();

    // 2. Continuous soft pulse ripple around tick mark
    Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(rippleScale, {
            toValue: 1.4,
            duration: 1400,
            useNativeDriver: useNative,
          }),
          Animated.timing(rippleOpacity, {
            toValue: 0,
            duration: 1400,
            useNativeDriver: useNative,
          }),
        ]),
        Animated.parallel([
          Animated.timing(rippleScale, {
            toValue: 0.8,
            duration: 0,
            useNativeDriver: useNative,
          }),
          Animated.timing(rippleOpacity, {
            toValue: 0.7,
            duration: 0,
            useNativeDriver: useNative,
          }),
        ]),
      ])
    ).start();

    // 3. Staggered fade & slide up for content
    Animated.parallel([
      Animated.timing(contentFade, {
        toValue: 1,
        duration: 400,
        delay: 150,
        useNativeDriver: useNative,
      }),
      Animated.timing(contentTranslateY, {
        toValue: 0,
        duration: 400,
        delay: 150,
        useNativeDriver: useNative,
      }),
    ]).start();

    // 4. Smooth timer bar leading to auto-redirect
    Animated.timing(redirectProgress, {
      toValue: 1,
      duration: 2200,
      useNativeDriver: false,
    }).start();

    // 5. Automatic redirect or move to next order
    const timer = setTimeout(() => {
      handleAction();
    }, 2400);

    return () => clearTimeout(timer);
  }, []);

  return (
    <ResponsiveContainer style={styles.container}>
      <Pressable
        onPress={handleAction}
        style={styles.screenInner}
        accessibilityRole="button"
        accessibilityLabel={hasMoreOrders ? `Proceed to Stop ${nextRemainingOrder?.stopSequence}` : "Redirect to home"}>
        {/* Top Header Pill */}
        <View style={styles.topBar}>
          <Text style={styles.stageTag}>11 / 12 · RIDER JOURNEY</Text>
          <View style={styles.statusPill}>
            <View style={styles.statusDot} />
            <Text style={styles.statusPillText}>Handover Verified</Text>
          </View>
        </View>

        {/* Center of Screen: Tick Mark + Order Delivered Successfully */}
        <View style={styles.centerSection}>
          <View style={styles.tickWrapper}>
            {/* Animated Pulsing Outer Ripple Ring */}
            <Animated.View
              style={[
                styles.rippleRing,
                {
                  transform: [{ scale: rippleScale }],
                  opacity: rippleOpacity,
                },
              ]}
            />

            {/* Bouncy Spring Badge */}
            <Animated.View
              style={[
                styles.tickCircle,
                {
                  transform: [{ scale: checkScale }],
                },
              ]}>
              <Text style={styles.tickGlyph}>✓</Text>
            </Animated.View>
          </View>

          {/* Staggered Animated Success Text */}
          <Animated.View
            style={[
              styles.messageBlock,
              {
                opacity: contentFade,
                transform: [{ translateY: contentTranslateY }],
              },
            ]}>
            <Text style={styles.headlineTitle}>
              {hasMoreOrders
                ? `Stop ${deliveredOrder?.stopSequence || 1} Delivered!`
                : 'All Orders Delivered!'}
            </Text>
            <Text style={styles.thanksText}>
              {hasMoreOrders ? 'Great job, Arjun!' : 'Shift Batch Complete!'}
            </Text>
            <Text style={styles.deliveredSubtitle}>
              {deliveredOrder?.customer?.name ? `${deliveredOrder.customer.name.split(' ')[0]}’s order` : 'Order'}{' '}
              <Text style={styles.boldOrderNum}>{deliveredOrder?.orderNumber || '#MR-1042'}</Text> was verified and handed over.
            </Text>

            {/* Next Stop Notice Card when multiple orders exist */}
            {hasMoreOrders && nextRemainingOrder && (
              <View style={styles.nextStopNoticeCard}>
                <View style={styles.nextStopNoticeTop}>
                  <View style={styles.nextStopNoticePill}>
                    <Text style={styles.nextStopNoticePillText}>
                      UP NEXT: STOP {nextRemainingOrder.stopSequence}
                    </Text>
                  </View>
                  <Text style={styles.nextStopNoticeDistance}>
                    {nextRemainingOrder.distanceKm || 1.6} km away
                  </Text>
                </View>
                <Text style={styles.nextStopNoticeName}>{nextRemainingOrder.customer.name}</Text>
                <Text style={styles.nextStopNoticeAddress} numberOfLines={2}>
                  📍 {nextRemainingOrder.customer.address}
                </Text>
              </View>
            )}

            {/* Auto-redirect indicator */}
            <View style={styles.redirectCard}>
              <View style={styles.redirectHeaderRow}>
                <View style={styles.pulseDot} />
                <Text style={styles.redirectText}>
                  {hasMoreOrders
                    ? `Opening Stop ${nextRemainingOrder?.stopSequence}: ${nextRemainingOrder?.customer?.name?.split(' ')[0]}...`
                    : 'Redirecting to home...'}
                </Text>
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
              <Text style={styles.tapHelper}>
                {hasMoreOrders
                  ? `Tap to continue to Stop ${nextRemainingOrder?.stopSequence} now →`
                  : 'Tap anywhere to continue immediately'}
              </Text>
            </View>
          </Animated.View>
        </View>

        {/* Balanced Bottom Spacer (No Button) */}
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
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  topBar: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.xs,
  },
  stageTag: {
    ...Typography.stage,
    color: Palette.muted,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.pastelPetal,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.primary,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.primary,
  },
  centerSection: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  tickWrapper: {
    width: 104,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    position: 'relative',
  },
  rippleRing: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#FFCAE4',
  },
  tickCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: Palette.pastelPetal,
    borderWidth: 3,
    borderColor: '#FFB8DC',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.elevated,
  },
  tickGlyph: {
    fontSize: 42,
    fontWeight: '900',
    color: Palette.primary,
    lineHeight: 46,
  },
  messageBlock: {
    width: '100%',
    alignItems: 'center',
  },
  headlineTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: Palette.ink,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  thanksText: {
    fontSize: 20,
    fontWeight: '800',
    color: Palette.primary,
    textAlign: 'center',
    marginTop: 4,
  },
  deliveredSubtitle: {
    ...Typography.bodyMedium,
    color: Palette.muted,
    textAlign: 'center',
    marginTop: 6,
    paddingHorizontal: Spacing.md,
    lineHeight: 20,
  },
  boldOrderNum: {
    fontWeight: '800',
    color: Palette.ink,
  },
  nextStopNoticeCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#F8FAFC',
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  nextStopNoticeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  nextStopNoticePill: {
    backgroundColor: Palette.pastelPetal,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.xs,
  },
  nextStopNoticePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: Palette.primary,
  },
  nextStopNoticeDistance: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.muted,
  },
  nextStopNoticeName: {
    fontSize: 15,
    fontWeight: '800',
    color: Palette.ink,
    marginBottom: 2,
  },
  nextStopNoticeAddress: {
    fontSize: 12,
    color: Palette.muted,
    lineHeight: 16,
  },
  redirectCard: {
    width: '100%',
    maxWidth: 320,
    marginTop: Spacing.lg,
    backgroundColor: Palette.white,
    borderColor: '#FFCAE4',
    borderWidth: 1.5,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    ...Shadows.card,
  },
  redirectHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.primary,
  },
  redirectText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  progressTrack: {
    width: '100%',
    height: 6,
    backgroundColor: '#F3F4F6',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Palette.primary,
    borderRadius: 3,
  },
  tapHelper: {
    ...Typography.captionSmall,
    color: Palette.muted,
    textAlign: 'center',
  },
  bottomSpacer: {
    height: 20,
  },
});
