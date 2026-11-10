import { useRouter } from 'expo-router';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Icon } from '@/components/ui/Icon';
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

  // Filter out AI slop prototype indicators like "04 / 12 · RIDER JOURNEY"
  const cleanStage = stage && !stage.includes('/ 12') && !stage.includes('RIDER JOURNEY') ? stage : null;

  return (
    <View style={styles.header}>
      {cleanStage ? <Text style={styles.stageText}>{cleanStage}</Text> : null}
      <View style={styles.mainRow}>
        <View style={styles.leftCol}>
          {showBack && (
            <Pressable
              onPress={handleBack}
              hitSlop={12}
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="Go back">
              <Icon name="arrow-left" size={20} color={Palette.ink} />
            </Pressable>
          )}
          <View style={styles.titleWrapper}>
            <Text style={[styles.title, Typography.h2]}>{title}</Text>
            {subtitle ? (
              <Text style={[styles.subtitle, Typography.caption]}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        {rightAction ? <View style={styles.rightAction}>{rightAction}</View> : null}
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
    borderBottomWidth: 1,
    borderBottomColor: Palette.line,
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
    minHeight: 40,
  },
  leftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
  },
  titleWrapper: {
    flex: 1,
  },
  title: {
    color: Palette.ink,
  },
  subtitle: {
    color: Palette.muted,
    marginTop: 2,
  },
  rightAction: {
    marginLeft: Spacing.md,
  },
});
