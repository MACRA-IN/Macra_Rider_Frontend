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
    bg: Palette.pastelPetal,
    text: Palette.primary,
    border: '#FFB8DC',
  },
  ongoing: {
    bg: Palette.pastelPetal,
    text: Palette.primary,
    border: '#FFB8DC',
  },
  ready: {
    bg: Palette.pastelPetal,
    text: Palette.primary,
    border: '#FFB8DC',
  },
  completed: {
    bg: '#DCFCE7',
    text: '#15803D',
    border: '#86EFAC',
  },
  delivered: {
    bg: '#DCFCE7',
    text: '#15803D',
    border: '#86EFAC',
  },
  error: {
    bg: Palette.redBg,
    text: Palette.redError,
    border: '#FECACA',
  },
  online: {
    bg: Palette.pastelPetal,
    text: Palette.primary,
    border: '#FFB8DC',
  },
  offline: {
    bg: '#F3F4F6',
    text: Palette.muted,
    border: Palette.line,
  },
  brand: {
    bg: Palette.pastelPetal,
    text: Palette.primary,
    border: '#FFB8DC',
  },
  default: {
    bg: '#F3F4F6',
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
  const isXs = size === 'xs';
  const isSm = size === 'sm';

  const getPadding = () => {
    if (isXs) return { paddingVertical: 2, paddingHorizontal: 6 };
    if (isSm) return { paddingVertical: 2.5, paddingHorizontal: 8 };
    return { paddingVertical: 4, paddingHorizontal: 10 };
  };

  const getFontSize = () => {
    if (isXs) return 9.5;
    if (isSm) return 11;
    return 12;
  };

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: currentVariant.bg,
          borderColor: currentVariant.border,
          ...getPadding(),
        },
        style,
      ]}>
      {dot && (
        <View
          style={[
            styles.dot,
            {
              backgroundColor: currentVariant.text,
              width: isXs ? 4 : isSm ? 5 : 6,
              height: isXs ? 4 : isSm ? 5 : 6,
            },
          ]}
        />
      )}
      <Text
        style={[
          styles.text,
          {
            color: currentVariant.text,
            fontSize: getFontSize(),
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
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  dot: {
    borderRadius: Radius.pill,
    marginRight: 6,
  },
  text: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
