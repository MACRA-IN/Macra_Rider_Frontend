import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { kitchenDirectionsUrl, openKitchenMap } from '@/services/display';
import { Icon } from './Icon';

/**
 * Clickable Google Maps URL link for a kitchen's location/address across kitchen detail cards.
 */
export function KitchenMapLink({ kitchen, origin = null, label, style }) {
  const url = kitchenDirectionsUrl(kitchen, origin);
  const text = label || kitchen?.address || kitchen?.location || (url ? 'Open kitchen in Google Maps' : '');
  if (!url && !text) return null;

  return (
    <Pressable
      href={url || undefined}
      target="_blank"
      rel="noopener noreferrer"
      accessibilityRole="link"
      role="link"
      accessibilityLabel={`Open ${kitchen?.name || 'kitchen'} location in Google Maps`}
      onPress={() => openKitchenMap(kitchen, origin)}
      hitSlop={8}
      style={({ pressed }) => [styles.link, pressed && styles.pressed, style]}>
      <Icon name="map-pin" size={14} color={Palette.actionPressed} />
      <Text style={styles.text} numberOfLines={2}>
        {text}
      </Text>
      <Text style={styles.arrow}>↗</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.sm,
    backgroundColor: Palette.blush,
    borderWidth: 1,
    borderColor: 'rgba(230, 0, 100, 0.16)',
  },
  pressed: {
    opacity: 0.8,
  },
  text: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Palette.ink,
  },
  arrow: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.actionPressed,
  },
});
