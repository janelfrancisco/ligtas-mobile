import React, { ReactNode } from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import { BaseCard } from './BaseCard';
import { colors } from '@/theme';

export interface AlertCardProps {
  title?: string;
  children: ReactNode;
  style?: ViewStyle;
  variant?: 'success' | 'warning' | 'danger' | 'info';
}

const alertBackground = {
  success: colors.success,
  warning: colors.warning,
  danger: colors.danger,
  info: colors.info,
} as const;

export function AlertCard({ title, children, style, variant = 'info' }: AlertCardProps) {
  return (
    <BaseCard backgroundColor={alertBackground[variant]} style={[styles.card, style]}>
      {children}
    </BaseCard>
  );
}

const styles = StyleSheet.create({
  card: {
    borderColor: colors.text.inverse,
    borderWidth: 1,
  },
});
