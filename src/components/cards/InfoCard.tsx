import React, { ReactNode } from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import { BaseCard } from './BaseCard';
import { colors } from '@/theme';

export interface InfoCardProps {
  title?: string;
  children: ReactNode;
  style?: ViewStyle;
}

export function InfoCard({ title, children, style }: InfoCardProps) {
  return (
    <BaseCard backgroundColor={colors.info} style={[styles.card, style]}>
      {children}
    </BaseCard>
  );
}

const styles = StyleSheet.create({
  card: {
    borderColor: colors.info,
    borderWidth: 1,
  },
});
