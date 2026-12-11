import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Shadows } from '@/constants/shadows';
import { Spacing } from '@/constants/spacing';

export function Card({
  children,
  style,
  padding = 'md',
  variant = 'flat',
  onPress,
}) {
  const getPadding = () => {
    switch (padding) {
      case 'none':
        return 0;
      case 'sm':
        return Spacing.sm;
      case 'lg':
        return Spacing.lg;
      case 'xl':
        return Spacing.xl;
      case 'md':
      default:
        return Spacing.md;
    }
  };

  const getVariantStyles = () => {
    switch (variant) {
      case 'elevated':
        return [styles.cardBase, styles.elevated];
      case 'highlighted':
        return [styles.cardBase, styles.highlighted];
      case 'flat':
      default:
        return [styles.cardBase, styles.flat];
    }
  };

  const content = (
    <View
      style={[
        getVariantStyles(),
        { padding: getPadding() },
        style,
      ]}>
      {children}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [{ opacity: pressed ? 0.92 : 1 }]}>
        {content}
      </Pressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  cardBase: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  flat: {
    backgroundColor: Palette.white,
  },
  elevated: {
    backgroundColor: Palette.white,
    ...Shadows.card,
  },
  // Same quiet card; kept as a name so older screens still render.
  highlighted: {
    backgroundColor: Palette.white,
    ...Shadows.card,
  },
});

