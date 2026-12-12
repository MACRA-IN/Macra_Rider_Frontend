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
          placeholderTextColor={Palette.muted}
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
    color: Palette.ink,
    marginBottom: 6,
    fontSize: 14,
    fontWeight: '600',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.line,
    borderRadius: Radius.md,
    height: 52,
    paddingHorizontal: 14,
  },
  inputWrapperFocused: {
    borderColor: Palette.primary,
    borderWidth: 1.5,
  },
  inputWrapperError: {
    borderColor: Palette.redError,
  },
  input: {
    flex: 1,
    minWidth: 0,
    color: Palette.ink,
    fontSize: 16,
    height: '100%',
    backgroundColor: 'transparent',
    borderWidth: 0,
    ...(Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } : {}),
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
  },
  helperText: {
    color: Palette.muted,
    marginTop: 4,
  },
});

