import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  style,
  textStyle,
}) {
  const isSm = size === 'sm';
  const isLg = size === 'lg';

  const getVariantStyles = () => {
    switch (variant) {
      case 'secondary':
        return {
          bg: Palette.pastelPetal,
          text: Palette.primary,
          border: 'transparent',
        };
      case 'outline':
        return {
          bg: Palette.white,
          text: Palette.ink,
          border: Palette.line,
        };
      case 'destructive':
        return {
          bg: Palette.white,
          text: Palette.redError,
          border: '#FECACA',
        };
      case 'ghost':
        return {
          bg: 'transparent',
          text: Palette.primary,
          border: 'transparent',
        };
      case 'primary':
      default:
        return {
          bg: disabled ? '#FFB2D4' : Palette.primary,
          text: '#FFFFFF', // Guaranteed white text on primary button
          border: 'transparent',
        };
    }
  };

  const vStyles = getVariantStyles();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: vStyles.bg,
          borderColor: vStyles.border,
          borderWidth: vStyles.border !== 'transparent' ? 1.5 : 0,
          height: isSm ? 40 : isLg ? 54 : 50,
          paddingHorizontal: isSm ? 14 : 20,
          opacity: pressed ? 0.88 : 1,
          width: fullWidth ? '100%' : 'auto',
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' ? '#FFFFFF' : Palette.primary}
        />
      ) : (
        <View style={styles.contentRow}>
          {leftIcon && <View style={styles.leftIconWrapper}>{leftIcon}</View>}
          <Text
            style={[
              styles.text,
              {
                color: variant === 'primary' ? '#FFFFFF' : disabled ? Palette.muted : vStyles.text,
                fontSize: isSm ? 13 : 15,
              },
              textStyle,
            ]}>
            {title}
          </Text>
          {rightIcon && <View style={styles.rightIconWrapper}>{rightIcon}</View>}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leftIconWrapper: {
    marginRight: 8,
  },
  rightIconWrapper: {
    marginLeft: 8,
  },
  text: {
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});
