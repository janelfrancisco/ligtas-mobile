import React, { ReactNode } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors, radius, shadows, spacing } from '@/theme';

export interface BaseCardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  backgroundColor?: string;
}

export function BaseCard({ children, style, backgroundColor }: BaseCardProps) {
  return (
    <View style={[styles.card, { backgroundColor: backgroundColor ?? colors.surface.default }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: spacing.md,
    backgroundColor: colors.surface.default,
    ...shadows.sm,
  },
});
