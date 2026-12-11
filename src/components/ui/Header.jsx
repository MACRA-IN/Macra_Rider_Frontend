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
import { clearApiCache } from '@/services/apiClient';
import { Icon } from './Icon';

export function Header({
  title,
  subtitle,
  stage,
  onBack,
  onRefresh,
  showRefresh = true,
  rightAction,
  showBack = false,
}) {
  const router = useRouter();
  const [refreshing, setRefreshing] = React.useState(false);

  const handleRefreshPress = async () => {
    if (refreshing) return;
    setRefreshing(true);
    clearApiCache();
    try {
      if (onRefresh) {
        await onRefresh();
      } else if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('macra:rider-refresh'));
      }
    } finally {
      setTimeout(() => setRefreshing(false), 300);
    }
  };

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

        {(showRefresh || rightAction) && (
          <View style={styles.rightAction}>
            {showRefresh && (
              <Pressable
                onPress={handleRefreshPress}
                hitSlop={10}
                style={({ pressed }) => [
                  styles.refreshBtn,
                  (pressed || refreshing) && styles.refreshBtnActive,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Refresh screen data">
                <Icon name="refresh" size={18} color={Palette.ink} />
              </Pressable>
            )}
            {rightAction}
          </View>
        )}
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
    gap: 8,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshBtnActive: {
    opacity: 0.65,
  },
});
