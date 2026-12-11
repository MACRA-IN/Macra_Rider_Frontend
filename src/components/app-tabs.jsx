import { usePathname, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui';
import { Palette } from '@/constants/colors';
import { Layout } from '@/constants/layout';
import { Shadows } from '@/constants/shadows';

export default function AppTabs() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);

  const tabs = [
    { name: 'Home', path: '/', icon: 'home' },
    { name: 'Orders', path: '/orders', icon: 'orders' },
    { name: 'Route', path: '/tracking', icon: 'route' },
    { name: 'Profile', path: '/profile', icon: 'profile' },
  ];

  return (
    <View style={styles.tabBarWrapper}>
      <View style={[styles.tabBarContainer, { paddingBottom: bottomPadding }]}>
        {tabs.map((tab) => {
          const isFocused = tab.path === '/' ? pathname === '/' || pathname === '/index' : pathname === tab.path;
          return (
            <TabButton
              key={tab.path}
              isFocused={isFocused}
              iconName={tab.icon}
              onPress={() => {
                if (!isFocused) {
                  router.push(tab.path);
                }
              }}>
              {tab.name}
            </TabButton>
          );
        })}
      </View>
    </View>
  );
}

export function TabButton({
  children,
  isFocused,
  iconName,
  ...props
}) {
  const activeColor = Palette.actionPressed; // #CC0058: passes contrast for small labels
  const inactiveColor = Palette.muted;
  const currentColor = isFocused ? activeColor : inactiveColor;

  return (
    <Pressable {...props} style={styles.tabButton}>
      <View style={[styles.iconWrapper, isFocused && styles.iconWrapperActive]}>
        <Icon name={iconName} size={22} color={currentColor} />
      </View>
      <Text style={[styles.tabLabel, { color: currentColor, fontWeight: isFocused ? '600' : '500' }]}>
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

