import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';

/**
 * Small, quiet status label in sentence case. Green = done / verified / online, amber = waiting or needs
 * attention, red = failed or cancelled, neutral otherwise. Pink is not used for status.
 */
const TONES = {
  success: { bg: Palette.successBg, text: Palette.success, border: Palette.successBorder },
  warning: { bg: Palette.warningBg, text: Palette.warning, border: Palette.warningBorder },
  error: { bg: Palette.redBg, text: Palette.redError, border: Palette.errorBorder },
  info: { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' },
  neutral: { bg: Palette.surface, text: '#52525B', border: Palette.line },
};

const VARIANT_TONE = {
  assigned: 'warning',
  pending: 'warning',
  preparing: 'warning',
  accepted: 'neutral',
  ongoing: 'info',
  ready: 'success',
  completed: 'success',
  delivered: 'success',
  verified: 'success',
  online: 'success',
  error: 'error',
  cancelled: 'error',
  offline: 'neutral',
  brand: 'neutral',
  default: 'neutral',
};

const sentence = (label) => {
  const text = String(label ?? '');
  if (text !== text.toUpperCase()) return text;
  const lower = text.toLowerCase().replace(/_/g, ' ');
  return lower.charAt(0).toUpperCase() + lower.slice(1);
};

export function Badge({ label, variant = 'default', tone, size = 'md', style }) {
  const t = TONES[tone || VARIANT_TONE[variant] || 'neutral'];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: t.bg, borderColor: t.border },
        size === 'sm' && styles.small,
        style,
      ]}>
      <Text style={[styles.text, { color: t.text }, size === 'sm' && styles.smallText]} numberOfLines={1}>
        {sentence(label)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: Radius.xs, paddingHorizontal: 8, paddingVertical: 3 },
  small: { paddingHorizontal: 7, paddingVertical: 2 },
  text: { fontSize: 12, fontWeight: '600', lineHeight: 16 },
  smallText: { fontSize: 12 },
});
