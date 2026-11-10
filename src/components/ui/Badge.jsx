import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';

const VARIANTS = {
  assigned: {
    bg: Palette.amberBg,
    text: Palette.amberAssigned,
    border: '#FDE68A',
  },
  accepted: {
    bg: '#F1F5F9',
    text: Palette.ink,
    border: Palette.line,
  },
  ongoing: {
    bg: Palette.accentTint,
    text: Palette.primary,
    border: '#FECDD3',
  },
  ready: {
    bg: Palette.accentTint,
    text: Palette.primary,
    border: '#FECDD3',
  },
  completed: {
    bg: '#F1F5F9',
    text: Palette.muted,
    border: Palette.line,
  },
  delivered: {
    bg: Palette.onlineBg,
    text: Palette.onlineIndicator,
    border: '#A7F3D0',
  },
  online: {
    bg: Palette.onlineBg,
    text: Palette.onlineIndicator,
    border: '#A7F3D0',
  },
  offline: {
    bg: '#F1F5F9',
    text: Palette.subtle,
    border: Palette.line,
  },
  error: {
    bg: Palette.redBg,
    text: Palette.redError,
    border: '#FECACA',
  },
  default: {
    bg: '#F1F5F9',
    text: Palette.muted,
    border: Palette.line,
  },
};

export function Badge({
  label,
  variant = 'default',
  size = 'md',
  dot = false,
  style,
  textStyle,
}) {
  const currentVariant = VARIANTS[variant.toLowerCase()] || VARIANTS.default;
  const isSm = size === 'sm';

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: currentVariant.bg,
          borderColor: currentVariant.border,
          paddingVertical: isSm ? 2 : 4,
          paddingHorizontal: isSm ? 6 : 8,
        },
        style,
      ]}>
      {dot && (
        <View
          style={[
            styles.dot,
            {
              backgroundColor: currentVariant.text,
              width: isSm ? 5 : 6,
              height: isSm ? 5 : 6,
            },
          ]}
        />
      )}
      <Text
        style={[
          styles.text,
          {
            color: currentVariant.text,
            fontSize: isSm ? 11 : 12,
          },
          textStyle,
        ]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  dot: {
    borderRadius: 3,
    marginRight: 6,
  },
  text: {
    fontWeight: '500',
    letterSpacing: 0,
  },
});
