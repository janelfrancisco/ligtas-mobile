import React, { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, ViewStyle, TextStyle } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useLanguage } from '@/contexts/LanguageContext';
import { colors, radius, spacing, typography } from '@/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'text';

export interface ButtonBaseProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  isLoading?: boolean;
  disabled?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
  testID?: string;
}

const variantStyles = {
  primary: {
    button: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    text: {
      color: colors.text.inverse,
    },
  },
  secondary: {
    button: {
      backgroundColor: colors.secondary,
      borderColor: colors.secondary,
    },
    text: {
      color: colors.text.inverse,
    },
  },
  outline: {
    button: {
      backgroundColor: 'transparent',
      borderColor: colors.primary,
    },
    text: {
      color: colors.primary,
    },
  },
  text: {
    button: {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
    },
    text: {
      color: colors.primary,
    },
  },
} as const;

export function ButtonBase({
  title,
  onPress,
  variant = 'primary',
  isLoading = false,
  disabled = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  accessibilityLabel,
  style,
  textStyle,
  testID,
}: ButtonBaseProps) {
  const { t } = useLanguage();
  const buttonStyle = [
    styles.button,
    variantStyles[variant].button,
    fullWidth && styles.fullWidth,
    disabled && styles.disabled,
    style,
  ] as ViewStyle[];

  const titleStyle = [
    styles.title,
    variantStyles[variant].text,
    textStyle,
    disabled && styles.disabledText,
  ] as TextStyle[];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || isLoading}
      style={({ pressed }) => [buttonStyle, pressed && !disabled && styles.pressed]}
      accessibilityLabel={t(accessibilityLabel ?? title)}
      accessibilityRole="button" accessibilityState={{ disabled: disabled || isLoading, busy: isLoading }}
      testID={testID}>
      {isLoading && <ActivityIndicator color={(variant === 'outline' || variant === 'text') ? colors.primary : colors.text.inverse} style={styles.loading} />}
      {leftIcon && !isLoading ? <View style={styles.iconWrapper}>{leftIcon}</View> : null}
      <Text style={titleStyle}>{title}</Text>
      {rightIcon && !isLoading ? <View style={styles.iconWrapper}>{rightIcon}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    minHeight: 48,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  title: {
    ...typography.styles.button, flexShrink: 1, textAlign: 'center',
  },
  iconWrapper: {
    marginHorizontal: spacing.xs,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.6,
  },
  disabledText: {
    color: colors.text.disabled,
  },
  loading: {
    marginRight: spacing.sm,
  },
});
