import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, spacing, typography } from '@/theme';
import { centerOccupancyPercentage } from '@/services/evacuationCenterMetrics';

type CapacityIndicatorProps = { occupied: number; capacity: number };

export function CapacityIndicator({ occupied, capacity }: CapacityIndicatorProps) {
  const percentage = centerOccupancyPercentage(capacity, occupied);
  const fillColor = percentage >= 100 ? colors.danger : percentage >= 75 ? colors.warning : colors.success;
  return (
    <View>
      <View style={styles.labelRow}>
        <Text style={styles.label}>Capacity</Text>
        <Text style={styles.value}>{percentage}%</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(percentage, 100)}%`, backgroundColor: fillColor }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.xs },
  label: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 20, color: colors.text.secondary },
  value: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 20, color: colors.text.primary },
  track: { height: 8, backgroundColor: colors.surface.elevated, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full },
});
