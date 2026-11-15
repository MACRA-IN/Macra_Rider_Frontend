import { useRouter } from 'expo-router';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Palette } from '@/constants/colors';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';

export function Header({
  title,
  subtitle,
  stage,
  onBack,
  rightAction,
  showBack = false,
}) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (router.canGoBack && router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <View style={styles.header}>
      {stage && <Text style={styles.stageText}>{stage}</Text>}
      <View style={styles.mainRow}>
        <View style={styles.leftCol}>
          {showBack && (
            <Pressable
              onPress={handleBack}
              hitSlop={10}
              style={styles.backButton}>
              <Text style={styles.backArrow}>←</Text>
            </Pressable>
          )}
          <View style={styles.titleCol}>
            <Text style={[styles.title, Typography.h2]} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={[styles.subtitle, Typography.caption]} numberOfLines={2}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        {rightAction && <View style={styles.rightAction}>{rightAction}</View>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    backgroundColor: Palette.canvas,
    flexShrink: 0,
  },
  stageText: {
    ...Typography.captionSmall,
    color: Palette.muted,
    marginBottom: 4,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  leftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  backButton: {
    paddingRight: Spacing.md,
    paddingVertical: 4,
  },
  backArrow: {
    fontSize: 22,
    color: Palette.ink,
    fontWeight: '700',
  },
  title: {
    color: Palette.ink,
  },
  subtitle: {
    color: Palette.muted,
    marginTop: 2,
  },
  rightAction: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
});
