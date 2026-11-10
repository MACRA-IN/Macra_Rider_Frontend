import React, { useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius } from '@/constants/radius';
import { Spacing } from '@/constants/spacing';
import { Typography } from '@/constants/typography';

export const Input = React.forwardRef(function Input(
  {
    label,
    helperText,
    error,
    leftElement,
    rightElement,
    style,
    inputStyle,
    ...rest
  },
  ref
) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={[styles.container, style]}>
      {label && <Text style={[styles.label, Typography.label]}>{label}</Text>}
      <View
        style={[
          styles.inputWrapper,
          isFocused && styles.inputWrapperFocused,
          error && styles.inputWrapperError,
        ]}>
        {leftElement && <View style={styles.leftElement}>{leftElement}</View>}
        <TextInput
          ref={ref}
          placeholderTextColor={Palette.slate400}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          style={[styles.input, inputStyle]}
          {...rest}
        />
        {rightElement && <View style={styles.rightElement}>{rightElement}</View>}
      </View>
      {error ? (
        <Text style={[styles.errorText, Typography.caption]}>{error}</Text>
      ) : helperText ? (
        <Text style={[styles.helperText, Typography.caption]}>{helperText}</Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginBottom: Spacing.md,
  },
  label: {
    color: Palette.inkSecondary,
    marginBottom: 6,
    fontSize: 13,
    fontWeight: '500',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.md,
    height: 44,
    paddingHorizontal: 12,
    ...Platform.select({
      web: {
        transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
      },
    }),
  },
  inputWrapperFocused: {
    borderColor: Palette.slate900,
    ...Platform.select({
      web: {
        boxShadow: '0 0 0 3px rgba(15, 23, 42, 0.08)',
      },
    }),
  },
  inputWrapperError: {
    borderColor: Palette.redError,
    ...Platform.select({
      web: {
        boxShadow: '0 0 0 3px rgba(225, 29, 72, 0.12)',
      },
    }),
  },
  input: {
    flex: 1,
    color: Palette.ink,
    fontSize: 14,
    height: '100%',
    ...Platform.select({
      web: {
        outlineStyle: 'none',
      },
    }),
  },
  leftElement: {
    marginRight: 8,
  },
  rightElement: {
    marginLeft: 8,
  },
  errorText: {
    color: Palette.redError,
    marginTop: 4,
    fontSize: 12,
  },
  helperText: {
    color: Palette.muted,
    marginTop: 4,
    fontSize: 12,
  },
});
