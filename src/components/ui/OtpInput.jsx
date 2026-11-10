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
  const activeIndex = Math.min(digits.length, length - 1);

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

      {/* 6 Visual Digit Boxes matching Figma specifications */}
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
    marginVertical: 10,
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
    maxWidth: 360,
  },
  digitBox: {
    width: 48,
    height: 56,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Palette.line,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      web: {
        userSelect: 'none',
        transition: 'all 0.15s ease-in-out',
      },
    }),
  },
  digitBoxFilled: {
    borderColor: '#A7D4C1',
    backgroundColor: Palette.white,
  },
  digitBoxActive: {
    borderColor: Palette.primary,
    borderWidth: 2,
    backgroundColor: '#F5FBF7',
    ...Platform.select({
      web: {
        boxShadow: '0 0 0 3px rgba(0, 132, 81, 0.12)',
      },
    }),
  },
  digitBoxError: {
    borderColor: Palette.redError,
    borderWidth: 2,
    backgroundColor: '#FEF2F2',
  },
  digitText: {
    fontSize: 24,
    fontWeight: '700',
    color: Palette.ink,
    includeFontPadding: false,
    textAlign: 'center',
  },
  cursorBar: {
    width: 2,
    height: 24,
    backgroundColor: Palette.primary,
    borderRadius: 1,
  },
  placeholderDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D1DDD6',
  },
});

