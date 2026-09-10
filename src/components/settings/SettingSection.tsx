import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, spacing, typography } from '@/theme';

export function SettingSection({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.section}><Text style={styles.title}>{title}</Text><BaseCard style={styles.card}>{children}</BaseCard></View>;
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.lg },
  title: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.text.secondary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: spacing.sm },
  card: { paddingVertical: spacing.xs },
});
