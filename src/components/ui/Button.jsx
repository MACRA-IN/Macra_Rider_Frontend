import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Typography } from '@/constants/typography';

/**
 * primary: filled pink (#E60064, white text 4.6:1) · outline: white with a neutral border ·
 * secondary: soft blush · destructive: red outline · ghost: text only.
 * Height 52 (lg) / 48 (md) / 40 (sm). While loading the button is disabled and announces busy.
 */
const VARIANTS = {
  primary: { bg: Palette.action, bgPressed: Palette.actionPressed, text: Palette.white, border: null },
  outline: { bg: Palette.white, bgPressed: Palette.surface, text: Palette.ink, border: Palette.line },
  secondary: { bg: Palette.blush, bgPressed: Palette.pastelPetal, text: Palette.actionPressed, border: null },
  destructive: { bg: Palette.white, bgPressed: Palette.redBg, text: Palette.redError, border: Palette.errorBorder },
  ghost: { bg: 'transparent', bgPressed: Palette.surface, text: Palette.actionPressed, border: null },
};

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
  accessibilityLabel,
  accessibilityHint,
  style,
  textStyle,
}) {
  const v = VARIANTS[variant] || VARIANTS.primary;
  const inactive = disabled || loading;
  const height = size === 'sm' ? 40 : size === 'lg' ? 52 : 48;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        {
          height,
          paddingHorizontal: size === 'sm' ? 14 : 20,
          backgroundColor: disabled && variant === 'primary' ? Palette.surface : pressed ? v.bgPressed : v.bg,
          borderWidth: v.border ? 1 : 0,
          borderColor: v.border || 'transparent',
          alignSelf: fullWidth ? 'stretch' : 'auto',
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={variant === 'primary' ? Palette.white : Palette.actionPressed} />
      ) : (
        <View style={styles.row}>
          {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
          <Text
            numberOfLines={1}
            style={[
              Typography.button,
              { color: disabled ? Palette.faint : v.text, fontSize: size === 'sm' ? 14 : 15 },
              disabled && variant === 'primary' && { color: Palette.muted },
              textStyle,
            ]}>
            {title}
          </Text>
          {rightIcon ? <View style={styles.rightIcon}>{rightIcon}</View> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', minWidth: 44 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  leftIcon: { marginRight: 8 },
  rightIcon: { marginLeft: 8 },
});
