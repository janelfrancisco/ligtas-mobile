import { StyleSheet, Text, View } from 'react-native';

import type { EvacuationCenterStatus } from '@/components/map/EvacuationCenterCard';
import type { RoadStatus } from '@/components/map/RoadCard';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type StatusBadgeProps = { status: EvacuationCenterStatus | RoadStatus };

const appearance: Record<EvacuationCenterStatus | RoadStatus, { background: string; text: string }> = {
  OPEN: { background: '#EAF9EF', text: colors.success },
  FULL: { background: '#FDEEEE', text: colors.danger },
  CLOSED: { background: '#F3F4F6', text: colors.text.secondary },
  PASSABLE: { background: '#EAF9EF', text: colors.success },
  LIMITED: { background: '#FFF4E5', text: '#D97706' },
  'NOT PASSABLE': { background: '#FDEEEE', text: colors.danger },
  FLOODED: { background: '#EAF3FF', text: colors.primary },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const colorsForStatus = appearance[status];
  return (
    <View style={[styles.badge, { backgroundColor: colorsForStatus.background }]}>
      <View style={[styles.dot, { backgroundColor: colorsForStatus.text }]} />
      <Text style={[styles.label, { color: colorsForStatus.text }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 6, gap: 5 },
  dot: { width: 6, height: 6, borderRadius: radius.full },
  label: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 10 },
});
