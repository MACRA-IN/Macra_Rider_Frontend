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
    if (disabled) {
      return {
        bg: '#F1F5F9',
        text: '#94A3B8',
        border: '#E2E8F0',
      };
    }

    switch (variant) {
      case 'secondary':
        return {
          bg: Palette.raised,
          text: Palette.ink,
          border: Palette.line,
        };
      case 'outline':
        return {
          bg: Palette.white,
          text: Palette.ink,
          border: Palette.line,
        };
      case 'destructive':
        return {
          bg: Palette.redError,
          text: Palette.white,
          border: 'transparent',
        };
      case 'ghost':
        return {
          bg: 'transparent',
          text: Palette.ink,
          border: 'transparent',
        };
      case 'primary':
      default:
        return {
          bg: Palette.primary,
          text: Palette.white,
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
          borderWidth: vStyles.border !== 'transparent' ? 1 : 0,
          height: isSm ? 36 : isLg ? 48 : 44,
          paddingHorizontal: isSm ? 12 : 18,
          opacity: pressed ? 0.92 : 1,
          width: fullWidth ? '100%' : 'auto',
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' || variant === 'destructive' ? '#FFFFFF' : Palette.ink}
        />
      ) : (
        <View style={styles.contentRow}>
          {leftIcon && <View style={styles.leftIconWrapper}>{leftIcon}</View>}
          <Text
            style={[
              styles.text,
              {
                color: vStyles.text,
                fontSize: isSm ? 13 : 14,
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
    fontWeight: '500',
    letterSpacing: 0,
  },
});
