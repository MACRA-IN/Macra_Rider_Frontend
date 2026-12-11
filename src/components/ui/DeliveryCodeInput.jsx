import React, { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Palette } from '@/constants/colors';

/**
 * Customer delivery code: one real numeric input (so paste, backspace and the number pad work natively) drawn
 * as separate digit slots. Never pre-filled; the rider types what the customer reads out.
 */
export function DeliveryCodeInput({ value, onChange, length = 4, invalid = false, disabled = false, label = 'Customer delivery code', errorId, hintId }) {
  const inputRef = useRef(null);
  const [focused, setFocused] = useState(false);
  const digits = String(value || '').split('');
  const active = Math.min(digits.length, length - 1);

  return (
    <View>
      <Text nativeID="delivery-code-label" style={styles.label}>
        {label}
      </Text>
      <Pressable onPress={() => inputRef.current?.focus()} style={styles.slots} accessible={false}>
        {Array.from({ length }, (_, i) => (
          <View
            key={i}
            style={[
              styles.slot,
              focused && i === active && styles.slotActive,
              invalid && styles.slotInvalid,
              disabled && styles.slotDisabled,
            ]}>
            <Text style={styles.digit}>{digits[i] || ''}</Text>
          </View>
        ))}
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, length))}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={length}
          editable={!disabled}
          autoComplete="off"
          importantForAutofill="no"
          caretHidden
          aria-labelledby="delivery-code-label"
          accessibilityLabel={label}
          aria-invalid={invalid || undefined}
          aria-describedby={[invalid ? errorId : null, hintId].filter(Boolean).join(' ') || undefined}
          style={[styles.hiddenInput, Platform.OS === 'web' && styles.webInput]}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', color: Palette.ink, marginBottom: 8 },
  slots: { flexDirection: 'row', gap: 10, position: 'relative' },
  slot: {
    flex: 1,
    maxWidth: 64,
    height: 56,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Palette.line,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotActive: { borderColor: Palette.action },
  slotInvalid: { borderColor: Palette.redError },
  slotDisabled: { backgroundColor: Palette.surface },
  digit: { fontSize: 24, fontWeight: '600', color: Palette.ink },
  hiddenInput: { ...StyleSheet.absoluteFillObject, opacity: 0.011, color: 'transparent', fontSize: 16 },
  webInput: { outlineStyle: 'none', cursor: 'text' },
});
