import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInputProps, ViewStyle } from 'react-native';
import { InputField } from './InputField';
import { colors, spacing, typography } from '@/theme';

export interface PasswordInputProps extends Omit<TextInputProps, 'secureTextEntry'> {
  label?: string;
  helperText?: string;
  errorMessage?: string;
  required?: boolean;
  backgroundVariant?: 'light' | 'dark';
  containerStyle?: ViewStyle;
}

export function PasswordInput(props: PasswordInputProps) {
  const [secure, setSecure] = useState(true);

  return (
    <InputField
      secureTextEntry={secure}
      rightElement={
        <Pressable onPress={() => setSecure(!secure)} accessibilityRole="button" style={styles.toggleButton}>
          <Text style={styles.toggleText}>{secure ? 'Show' : 'Hide'}</Text>
        </Pressable>
      }
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  toggleButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  toggleText: {
    ...typography.styles.button,
    color: colors.primary,
  },
});
