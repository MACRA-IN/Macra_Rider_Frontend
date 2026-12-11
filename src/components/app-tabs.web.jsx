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

const styles = StyleSheet.create({
  tabBarWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Palette.white,
    borderTopWidth: 1,
    borderTopColor: Palette.line,
    ...Shadows.header,
  },
  tabBarContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 8,
    maxWidth: Layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    cursor: 'pointer',
  },
  iconWrapper: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    marginBottom: 2,
  },
  iconWrapperActive: {
    backgroundColor: Palette.pastelPetal,
  },
  tabLabel: {
    fontSize: 11,
    marginTop: 1,
  },
});
