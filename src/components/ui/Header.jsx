import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';
import { clearApiCache } from '@/services/apiClient';
import { Icon } from './Icon';

/** 40px round icon action with a 44px touch target and an optional real unread count. */
export function HeaderIconButton({ icon, label, onPress, badgeCount = 0, busy = false }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={badgeCount > 0 ? `${label}, ${badgeCount} unread` : label}
      style={({ pressed }) => [styles.iconBtn, (pressed || busy) && styles.iconBtnPressed]}>
      <Icon name={icon} size={19} color={Palette.ink} />
      {badgeCount > 0 ? (
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{badgeCount > 9 ? '9+' : badgeCount}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function useRefresh(onRefresh) {
  const [refreshing, setRefreshing] = React.useState(false);
  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    clearApiCache();
    try {
      if (onRefresh) await onRefresh();
      else if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('macra:rider-refresh'));
    } finally {
      setTimeout(() => setRefreshing(false), 300);
    }
  };
  return [refreshing, refresh];
}

/** Home header: "macra. RIDER" wordmark with refresh, chat and notifications. */
export function BrandHeader({ onRefresh, rightAction }) {
  const [refreshing, refresh] = useRefresh(onRefresh);
  return (
    <View style={styles.header}>
      <View style={styles.mainRow}>
        <View accessibilityRole="header" accessibilityLabel="Macra Rider">
          <Text style={styles.wordmark}>
            macra<Text style={{ color: Palette.primary }}>.</Text>
          </Text>
          <Text style={styles.wordmarkSub}>Rider</Text>
        </View>
        <View style={styles.rightAction}>
          <HeaderIconButton icon="refresh" label="Refresh" onPress={refresh} busy={refreshing} />
          {rightAction}
        </View>
      </View>
    </View>
  );
}

/** Page header: optional back, title, one-line supporting text, refresh. */
export function Header({ title, subtitle, onBack, onRefresh, showRefresh = true, rightAction, showBack = false }) {
  const router = useRouter();
  const [refreshing, refresh] = useRefresh(onRefresh);

  const handleBack = () => {
    if (onBack) onBack();
    else if (router.canGoBack && router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <View style={styles.header}>
      {showBack ? (
        <View style={[styles.mainRow, { marginBottom: Spacing.sm }]}>
          <HeaderIconButton icon="arrow-left" label="Back" onPress={handleBack} />
          <View style={styles.rightAction}>
            {showRefresh ? <HeaderIconButton icon="refresh" label="Refresh" onPress={refresh} busy={refreshing} /> : null}
            {rightAction}
          </View>
        </View>
      ) : null}
      <View style={styles.mainRow}>
        <View style={styles.titleCol}>
          <Text style={Typography.h2} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? (
            <Text style={[Typography.secondary, styles.subtitle]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {!showBack && (showRefresh || rightAction) ? (
          <View style={styles.rightAction}>
            {showRefresh ? <HeaderIconButton icon="refresh" label="Refresh" onPress={refresh} busy={refreshing} /> : null}
            {rightAction}
          </View>
        ) : null}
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
  mainRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md },
  titleCol: { flex: 1, minWidth: 0 },
  subtitle: { marginTop: 2 },
  rightAction: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  wordmark: { fontSize: 24, fontWeight: '700', color: Palette.ink, letterSpacing: -0.5, lineHeight: 28 },
  wordmarkSub: { fontSize: 11, fontWeight: '600', color: Palette.muted, letterSpacing: 2.5, textTransform: 'uppercase' },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: { backgroundColor: Palette.surface },
  countBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: Palette.action,
    borderWidth: 2,
    borderColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { color: Palette.white, fontSize: 10, fontWeight: '700', lineHeight: 12 },
});
