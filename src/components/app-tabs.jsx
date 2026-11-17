import {
  Tabs,
  TabList,
  TabTrigger,
  TabSlot,
} from 'expo-router/ui';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Layout } from '@/constants/layout';
import { Shadows } from '@/constants/shadows';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton iconName="home">Home</TabButton>
          </TabTrigger>
          <TabTrigger name="orders" href="/orders" asChild>
            <TabButton iconName="orders">Orders</TabButton>
          </TabTrigger>
          <TabTrigger name="tracking" href="/tracking" asChild>
            <TabButton iconName="route">Route</TabButton>
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton iconName="profile">Profile</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({
  children,
  isFocused,
  iconName,
  ...props
}) {
  const activeColor = Palette.primary; // Neon Pink #FF2B85
  const inactiveColor = Palette.muted; // Neutral Grey #676E79
  const currentColor = isFocused ? activeColor : inactiveColor;

  return (
    <Pressable {...props} style={styles.tabButton}>
      <View style={[styles.iconWrapper, isFocused && styles.iconWrapperActive]}>
        <Icon name={iconName} size={22} color={currentColor} />
      </View>
      <Text style={[styles.tabLabel, { color: currentColor, fontWeight: isFocused ? '700' : '500' }]}>
        {children}
      </Text>
    </Pressable>
  );
}

export function CustomTabList(props) {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <View style={styles.tabBarWrapper}>
      <View
        {...props}
        style={[
          styles.tabBarContainer,
          { paddingBottom: bottomPadding },
        ]}>
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBarWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    backgroundColor: 'transparent',
    pointerEvents: 'box-none',
    zIndex: 999,
  },
  tabBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    maxWidth: Layout.maxContentWidth,
    backgroundColor: Palette.white,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
    paddingTop: 8,
    ...Shadows.card,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconWrapper: {
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapperActive: {
    transform: [{ scale: 1.05 }],
  },
  tabLabel: {
    fontSize: 11,
    marginTop: 3,
    letterSpacing: -0.2,
  },
});

