import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, radius, spacing, typography } from '@/theme';

export interface BadgeProps {
  label: string;
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info';
  style?: ViewStyle;
}

const badgeColors = {
  primary: colors.primary,
  secondary: colors.secondary,
  success: colors.success,
  warning: colors.warning,
  danger: colors.danger,
  info: colors.info,
} as const;

export function Badge({ label, variant = 'primary', style }: BadgeProps) {
  return (
    <View style={[styles.badge, { backgroundColor: badgeColors[variant] }, style]}>
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
  },
  label: {
    ...typography.styles.caption,
    color: colors.text.inverse,
  },
});
