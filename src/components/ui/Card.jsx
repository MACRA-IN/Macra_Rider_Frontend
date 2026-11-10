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
        return Spacing.sm; // 12
      case 'lg':
        return Spacing.lg; // 20
      case 'xl':
        return Spacing.xl; // 24
      case 'md':
      default:
        return Spacing.md; // 16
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
        style={({ pressed }) => [{ opacity: pressed ? 0.94 : 1 }]}>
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
  highlighted: {
    backgroundColor: Palette.white,
    borderColor: '#CBD5E1',
    ...Shadows.card,
  },
});
