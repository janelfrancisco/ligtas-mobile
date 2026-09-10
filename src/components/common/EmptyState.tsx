import React, { ReactNode } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, radius, spacing, typography } from '@/theme';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  style?: ViewStyle;
}

export function EmptyState({ title, description, icon, style }: EmptyStateProps) {
  return (
    <View style={[styles.container, style]}>
      {icon ? <View style={styles.iconWrapper}>{icon}</View> : null}
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.default,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  iconWrapper: {
    marginBottom: spacing.sm,
  },
  title: {
    ...typography.styles.title,
    color: colors.text.primary,
    textAlign: 'center',
  },
  description: {
    ...typography.styles.body,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
