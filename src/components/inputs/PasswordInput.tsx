import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInputProps, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { InputField } from './InputField';
import { colors, spacing } from '@/theme';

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
          <Ionicons name={secure ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.primary} />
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
    justifyContent: 'center',
    alignItems: 'center',
  },
});
