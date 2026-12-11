import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Icon } from './Icon';

/**
 * Accessible checkbox: 22px box, the whole row is the 44px+ touch target. Neutral border when unchecked,
 * pink fill with a white tick when checked, red border when `invalid`.
 */
export function Checkbox({ checked, onChange, label, disabled = false, invalid = false, describedBy, style }) {
  return (
    <Pressable
      onPress={() => !disabled && onChange?.(!checked)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={typeof label === 'string' ? label : undefined}
      aria-describedby={describedBy}
      style={({ pressed }) => [styles.row, pressed && !disabled && styles.pressed, style]}>
      <View
        style={[
          styles.box,
          checked && styles.boxChecked,
          invalid && !checked && styles.boxInvalid,
          disabled && styles.boxDisabled,
        ]}>
        {checked ? <Icon name="check" size={15} color={Palette.white} strokeWidth={3} /> : null}
      </View>
      {typeof label === 'string' ? <Text style={[styles.label, disabled && styles.labelDisabled]}>{label}</Text> : label}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 6, borderRadius: 10 },
  pressed: { backgroundColor: Palette.surface },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#A1A1AA',
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: Palette.action, borderColor: Palette.action },
  boxInvalid: { borderColor: Palette.redError },
  boxDisabled: { opacity: 0.5 },
  label: { flex: 1, fontSize: 15, lineHeight: 21, color: Palette.ink },
  labelDisabled: { color: Palette.muted },
});
