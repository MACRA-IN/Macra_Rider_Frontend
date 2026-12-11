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
  length = 4,
  error = false,
  autoFocus = true,
  disabled = false,
  style,
}) {
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef(null);
  const lastSubmittedRef = useRef('');

  useEffect(() => {
    if (value.length < length) {
      lastSubmittedRef.current = '';
    }
  }, [value, length]);

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [autoFocus]);

  const handleChangeText = (text) => {
    // Only accept numeric digits and preserve leading zeroes cleanly
    const cleaned = String(text || '').replace(/\D/g, '').slice(0, length);
    onChange?.(cleaned);

    if (cleaned.length === length && cleaned !== lastSubmittedRef.current) {
      lastSubmittedRef.current = cleaned;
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
      {/* Single logical input capturing full OTP autofill, paste, and manual keypad entry */}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={handleChangeText}
        maxLength={length}
        keyboardType="number-pad"
        textContentType={Platform.OS === 'ios' ? 'oneTimeCode' : undefined}
        autoComplete={
          Platform.OS === 'android'
            ? 'sms-otp'
            : Platform.OS === 'web'
            ? 'one-time-code'
            : undefined
        }
        editable={!disabled}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        style={styles.hiddenInput}
        caretHidden={true}
        aria-label="One time verification code"
      />

      {/* One visual box per digit */}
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
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    opacity: 0,
    zIndex: 10,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        outlineStyle: 'none',
        outlineWidth: 0,
      },
    }),
  },
  boxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
    maxWidth: 340,
    alignSelf: 'center',
  },
  digitBox: {
    flex: 1,
    height: 52,
    marginHorizontal: 3,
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
        boxShadow: '0 0 0 3px rgba(255, 43, 133, 0.12)',
      },
    }),
  },
  digitBoxError: {
    borderColor: Palette.redError,
    borderWidth: 2,
    backgroundColor: '#FEF2F2',
  },
  digitText: {
    fontSize: 22,
    fontWeight: '700',
    color: Palette.ink,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
    ...Platform.select({
      android: {
        lineHeight: 28,
      },
    }),
  },
  cursorBar: {
    width: 2,
    height: 22,
    backgroundColor: Palette.primary,
    borderRadius: 1,
    alignSelf: 'center',
  },
  placeholderDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#D1DDD6',
    alignSelf: 'center',
  },
});

