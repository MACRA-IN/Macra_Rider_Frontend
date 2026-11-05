import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';

export function SwipeButton({
  title = 'Slide to complete delivery',
  onComplete,
  disabled = false,
  loading = false,
  style,
}) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [completed, setCompleted] = useState(false);

  const thumbSize = 48;
  const padding = 4;
  const maxDrag = Math.max(0, trackWidth - thumbSize - padding * 2);

  const panX = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  // Subtle pulsing shimmer on the arrows
  useEffect(() => {
    const useNative = Platform.OS !== 'web';
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 6,
          duration: 900,
          useNativeDriver: useNative,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 900,
          useNativeDriver: useNative,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabled && !loading && !completed,
      onMoveShouldSetPanResponder: (_, gesture) => {
        return !disabled && !loading && !completed && Math.abs(gesture.dx) > 3;
      },
      onPanResponderMove: (_, gesture) => {
        if (disabled || loading || completed || maxDrag <= 0) return;
        const clampedX = Math.max(0, Math.min(gesture.dx, maxDrag));
        panX.setValue(clampedX);
      },
      onPanResponderRelease: (_, gesture) => {
        if (disabled || loading || completed || maxDrag <= 0) return;

        // If swiped more than 65% of track, complete the action
        if (gesture.dx >= maxDrag * 0.65) {
          triggerComplete();
        } else {
          // Spring back to start
          Animated.spring(panX, {
            toValue: 0,
            friction: 6,
            tension: 50,
            useNativeDriver: Platform.OS !== 'web',
          }).start();
        }
      },
    })
  ).current;

  const triggerComplete = () => {
    Animated.timing(panX, {
      toValue: maxDrag,
      duration: 180,
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      setCompleted(true);
      if (onComplete) {
        onComplete();
      }
    });
  };

  const handleTrackClick = () => {
    // Accessibility / quick click fallback
    if (!disabled && !loading && !completed && maxDrag > 0) {
      triggerComplete();
    }
  };

  // Text opacity fades out as thumb approaches right edge
  const textOpacity = maxDrag > 0
    ? panX.interpolate({
        inputRange: [0, maxDrag * 0.5, maxDrag],
        outputRange: [1, 0.4, 0],
        extrapolate: 'clamp',
      })
    : 1;

  // Active fill width tracks the thumb
  const fillWidth = maxDrag > 0
    ? panX.interpolate({
        inputRange: [0, maxDrag],
        outputRange: [thumbSize + padding * 2, trackWidth],
        extrapolate: 'clamp',
      })
    : thumbSize + padding * 2;

  return (
    <View
      style={[styles.container, disabled && styles.containerDisabled, style]}
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}>
      {/* Expanding progress fill behind the thumb */}
      <Animated.View
        style={[
          styles.fillTrack,
          {
            width: fillWidth,
            backgroundColor: completed ? Palette.primary : Palette.pastelPetal,
          },
        ]}
      />

      {/* Centered instruction label with animated chevron */}
      <Animated.View
        style={[styles.labelRow, { opacity: textOpacity }]}
        pointerEvents="none">
        <Text style={styles.labelText}>{title}</Text>
        <Animated.View style={{ transform: [{ translateX: pulseAnim }] }}>
          <Text style={styles.arrowGlyph}>»»</Text>
        </Animated.View>
      </Animated.View>

      {/* Draggable thumb / handle */}
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.thumb,
          {
            transform: [{ translateX: panX }],
            backgroundColor: completed ? '#17191C' : Palette.primary,
          },
        ]}>
        {loading ? (
          <ActivityIndicator size="small" color={Palette.white} />
        ) : completed ? (
          <Text style={styles.thumbIcon}>✓</Text>
        ) : (
          <Animated.View style={{ transform: [{ translateX: pulseAnim }] }}>
            <Text style={styles.thumbIcon}>›</Text>
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 56,
    width: '100%',
    backgroundColor: '#FFF0F7',
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: '#FFCAE4',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
    padding: 4,
    ...(Platform.OS === 'web'
      ? {
          userSelect: 'none',
          cursor: 'grab',
        }
      : {}),
  },
  containerDisabled: {
    opacity: 0.6,
  },
  fillTrack: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 28,
  },
  labelRow: {
    position: 'absolute',
    left: 56,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  labelText: {
    fontSize: 14,
    fontWeight: '800',
    color: Palette.primary,
    letterSpacing: 0.2,
  },
  arrowGlyph: {
    fontSize: 14,
    fontWeight: '900',
    color: Palette.primary,
    letterSpacing: -1,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Palette.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 4,
    zIndex: 5,
  },
  thumbIcon: {
    color: Palette.white,
    fontSize: 22,
    fontWeight: '900',
    lineHeight: 24,
  },
});

