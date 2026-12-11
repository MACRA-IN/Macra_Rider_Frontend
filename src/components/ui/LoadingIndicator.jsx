import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { RiderSkeleton } from './Skeleton';

export function LoadingIndicator({
  message = 'Loading...',
  fullScreen = false,
  variant = 'list',
  spinner = false,
}) {
  if (fullScreen && !spinner) {
    return (
      <View style={styles.skeletonWrap}>
        <RiderSkeleton variant={variant} />
      </View>
    );
  }
  return (
    <View style={[styles.container, fullScreen && styles.fullScreen]}>
      <ActivityIndicator size="large" color={Palette.primary} />
      {message && <Text style={[styles.message, Typography.caption]}>{message}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  skeletonWrap: {
    flex: 1,
  },
  container: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullScreen: {
    flex: 1,
    minHeight: 250,
  },
  message: {
    marginTop: 12,
    color: Palette.muted,
  },
});

