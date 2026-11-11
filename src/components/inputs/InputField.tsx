import React, { ReactNode, useState, type Ref } from 'react';
import { StyleProp, StyleSheet, TextInput as RNTextInput, TextInputProps, View, ViewStyle, TextStyle } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useLanguage } from '@/contexts/LanguageContext';
import { colors, radius, spacing, typography } from '@/theme';

export interface InputFieldProps extends Omit<TextInputProps, 'style'> {
  inputRef?: Ref<RNTextInput>;
  label?: string;
  helperText?: string;
  errorMessage?: string;
  required?: boolean;
  backgroundVariant?: 'light' | 'dark';
  leftElement?: ReactNode;
  rightElement?: ReactNode;
  containerStyle?: ViewStyle;
  inputStyle?: TextStyle;
  style?: StyleProp<TextStyle>;
}

export function InputField({
  inputRef,
  label,
  helperText,
  errorMessage,
  required = false,
  backgroundVariant = 'light',
  leftElement,
  rightElement,
  containerStyle,
  inputStyle,
  style,
  ...inputProps
}: InputFieldProps) {
  const { t } = useLanguage();
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(errorMessage);
  const backgroundColor = backgroundVariant === 'dark' ? colors.neutral[900] : colors.surface.default;
  const textColor = backgroundVariant === 'dark' ? colors.text.inverse : colors.text.primary;
  const borderColor = hasError ? colors.danger : focused ? colors.primary : colors.border.default;

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <Text style={styles.label} accessibilityRole="header">
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
      ) : null}
      <View style={[styles.inputWrapper, { backgroundColor, borderColor }]}> 
        {leftElement ? <View style={styles.sideElement}>{leftElement}</View> : null}
        <RNTextInput
          ref={inputRef}
          placeholderTextColor={colors.text.secondary}
          style={[styles.input, { color: textColor }, inputStyle, style]}
          {...inputProps}
          onFocus={(event) => { setFocused(true); inputProps.onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); inputProps.onBlur?.(event); }}
          placeholder={inputProps.placeholder ? t(inputProps.placeholder) : inputProps.placeholder}
          accessibilityLabel={(inputProps.accessibilityLabel ?? label) ? t(inputProps.accessibilityLabel ?? label!) : undefined}
        />
        {rightElement ? <View style={styles.sideElement}>{rightElement}</View> : null}
      </View>
      {errorMessage ? <Text accessibilityLiveRegion="polite" style={styles.errorText}>{errorMessage}</Text> : helperText ? <Text style={styles.helperText}>{helperText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: spacing.xs,
  },
  label: {
    ...typography.styles.body,
    color: colors.text.primary,
  },
  required: {
    color: colors.danger,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    minHeight: 48,
  },
  sideElement: {
    marginHorizontal: spacing.xs,
  },
  input: {
    flex: 1,
    ...typography.styles.body,
    paddingVertical: spacing.sm,
  },
  helperText: {
    ...typography.styles.caption,
    color: colors.text.secondary,
  },
  errorText: {
    ...typography.styles.caption,
    color: colors.danger,
  },
});
