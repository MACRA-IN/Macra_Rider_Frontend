import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Typography } from '@/constants/typography';

export function LoadingIndicator({
  message = 'Loading...',
  fullScreen = false,
}) {
  return (
    <View style={[styles.container, fullScreen && styles.fullScreen]}>
      <ActivityIndicator size="small" color={Palette.slate700} />
      {message && <Text style={[styles.message, Typography.caption]}>{message}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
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

