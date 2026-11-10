import React, { useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';

export function OtpInput({
  value = '',
  onChange,
  onComplete,
  length = 6,
  error = false,
  autoFocus = true,
  disabled = false,
  style,
}) {
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [autoFocus]);

  const handleChangeText = (text) => {
    // Only accept numeric digits
    const cleaned = text.replace(/\D/g, '').slice(0, length);
    onChange?.(cleaned);

    if (cleaned.length === length) {
      onComplete?.(cleaned);
    }
  };

  const handleContainerPress = () => {
    if (!disabled && inputRef.current) {
      inputRef.current.focus();
    }
  };

  const digits = value.split('');

  return (
    <Pressable
      onPress={handleContainerPress}
      style={[styles.container, style]}>
      {/* Invisible actual input capturing all keyboard, paste, and auto-fill events */}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={handleChangeText}
        maxLength={length}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        editable={!disabled}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        style={styles.hiddenInput}
        caretHidden={true}
        aria-label="One time verification code"
      />

      {/* 6 Visual Digit Boxes with clean enterprise slate styling */}
      <View style={styles.boxesRow}>
        {Array.from({ length }).map((_, index) => {
          const digit = digits[index] || '';
          const isCurrentActive = isFocused && index === digits.length;
          const isFilled = !!digit;

          return (
            <View
              key={index}
              style={[
                styles.digitBox,
                isFilled && styles.digitBoxFilled,
                isCurrentActive && styles.digitBoxActive,
                error && styles.digitBoxError,
              ]}>
              {digit ? (
                <Text style={styles.digitText}>{digit}</Text>
              ) : isCurrentActive ? (
                <View style={styles.cursorBar} />
              ) : (
                <View style={styles.placeholderDot} />
              )}
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 12,
    position: 'relative',
  },
  hiddenInput: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    opacity: 0,
    zIndex: 2,
    ...Platform.select({
      web: {
        cursor: 'pointer',
      },
    }),
  },
  boxesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 340,
  },
  digitBox: {
    width: 44,
    height: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.line,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: {
        userSelect: 'none',
        transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
      },
    }),
  },
  digitBoxFilled: {
    borderColor: Palette.slate400,
    backgroundColor: Palette.white,
  },
  digitBoxActive: {
    borderColor: Palette.slate900,
    borderWidth: 1.5,
    backgroundColor: Palette.white,
    ...Platform.select({
      web: {
        boxShadow: '0 0 0 3px rgba(15, 23, 42, 0.08)',
      },
    }),
  },
  digitBoxError: {
    borderColor: Palette.redError,
    borderWidth: 1.5,
    backgroundColor: Palette.redSoft,
  },
  digitText: {
    fontSize: 20,
    fontWeight: '600',
    color: Palette.ink,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
    textAlign: 'center',
  },
  cursorBar: {
    width: 2,
    height: 20,
    backgroundColor: Palette.accent,
    borderRadius: 1,
  },
  placeholderDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Palette.slate300,
  },
});
