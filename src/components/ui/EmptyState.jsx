import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';

export function EmptyState({
  title = 'No orders found',
  description = 'New assignments will show up here once dispatched.',
  icon = 'package',
  action,
}) {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <Icon name={icon} size={24} color={Palette.muted} />
      </View>
      <Text style={[styles.title, Typography.h3]}>{title}</Text>
      <Text style={[styles.description, Typography.caption]}>{description}</Text>
      {action && <View style={styles.actionWrapper}>{action}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 220,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: Palette.slate100,
    borderWidth: 1,
    borderColor: Palette.slate200,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    color: Palette.ink,
    textAlign: 'center',
    marginBottom: 4,
  },
  description: {
    color: Palette.muted,
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 18,
  },
  actionWrapper: {
    marginTop: 16,
  },
});
