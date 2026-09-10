import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, typography, spacing } from '@/theme';

export interface SectionTitleProps {
  title: string;
  subtitle?: string;
  style?: ViewStyle;
}

export function SectionTitle({ title, subtitle, style }: SectionTitleProps) {
  return (
    <View style={[styles.container, style]}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  title: {
    ...typography.styles.heading,
    color: colors.text.primary,
  },
  subtitle: {
    ...typography.styles.body,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
});
