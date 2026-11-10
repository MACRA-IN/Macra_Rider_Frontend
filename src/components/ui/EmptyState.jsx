import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';

export function EmptyState({
  title = 'No orders found',
  description = 'New assignments will show up here once dispatched.',
  icon = '📦',
  action,
}) {
  return (
    <View style={styles.container}>
      <Text style={styles.icon}>{icon}</Text>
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
  icon: {
    fontSize: 40,
    marginBottom: 12,
  },
  title: {
    color: Palette.ink,
    textAlign: 'center',
    marginBottom: 6,
  },
  description: {
    color: Palette.muted,
    textAlign: 'center',
    maxWidth: 280,
  },
  actionWrapper: {
    marginTop: 16,
  },
});

