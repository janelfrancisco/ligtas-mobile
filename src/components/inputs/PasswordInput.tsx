import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputProps, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { InputField } from './InputField';
import { colors, spacing } from '@/theme';
import { useLanguage } from '@/contexts/LanguageContext';

export interface PasswordInputProps extends Omit<TextInputProps, 'secureTextEntry'> {
  label?: string;
  helperText?: string;
  errorMessage?: string;
  required?: boolean;
  backgroundVariant?: 'light' | 'dark';
  containerStyle?: ViewStyle;
}

export function PasswordInput(props: PasswordInputProps) {
  const { t } = useLanguage();
  const [secure, setSecure] = useState(true);
  const input = useRef<TextInput>(null);
  const selection = useRef({ start: props.value?.length ?? 0, end: props.value?.length ?? 0 });
  const toggle = () => {
    const focused = input.current?.isFocused();
    const position = selection.current;
    setSecure((current) => !current);
    if (focused) requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setNativeProps({ selection: position });
    });
  };

  return (
    <InputField
      inputRef={input}
      autoCapitalize="none"
      autoCorrect={false}
      secureTextEntry={secure}
      rightElement={
        <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={t(secure ? 'Show password' : 'Hide password')} style={styles.toggleButton}>
          <Ionicons name={secure ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.primary} />
        </Pressable>
      }
      {...props}
      onSelectionChange={(event) => {
        selection.current = event.nativeEvent.selection;
        props.onSelectionChange?.(event);
      }}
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
