import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';

const legendItems = [
  { label: 'Passable', color: colors.success },
  { label: 'Not Passable', color: colors.danger },
  { label: 'Limited', color: colors.warning },
  { label: 'Evac Center', color: colors.primary },
] as const;

/** Floating key for the map status markers. */
export function MapLegend() {
  return (
    <View style={styles.legend} accessible accessibilityLabel="Map legend">
      {legendItems.map((item) => (
        <View key={item.label} style={styles.item}>
          <View style={[styles.dot, { backgroundColor: item.color }]} />
          <Text style={styles.label}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    zIndex: 2,
    backgroundColor: colors.background.elevated,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: 6,
    ...shadows.md,
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  label: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    color: colors.text.secondary,
    fontSize: 10,
    lineHeight: 14,
  },
});
