import { StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import type { EvacuationCenterStatus } from '@/components/map/EvacuationCenterCard';
import type { RoadStatus } from '@/components/map/RoadCard';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';
import { roadStatusColors } from './mapStatusColors';

type StatusBadgeProps = { status: EvacuationCenterStatus | RoadStatus };

const appearance: Record<EvacuationCenterStatus | RoadStatus, { background: string; text: string }> = {
  OPEN: { background: '#EAF9EF', text: colors.success },
  'NEARLY FULL': { background: '#FFF4E5', text: '#B45309' },
  FULL: { background: '#FDEEEE', text: colors.danger },
  CLOSED: { background: '#F3F4F6', text: colors.text.secondary },
  UNAVAILABLE: { background: '#F3F4F6', text: colors.text.secondary },
  FLOODED: { background: '#E0F2FE', text: '#0284c7' },
  PASSABLE: { background: '#EAF9EF', text: roadStatusColors.PASSABLE },
  LIMITED: { background: '#FFF4E5', text: roadStatusColors.LIMITED },
  'NOT PASSABLE': { background: '#FDEEEE', text: roadStatusColors['NOT PASSABLE'] },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const colorsForStatus = appearance[status];
  return (
    <View style={[styles.badge, { backgroundColor: colorsForStatus.background }]}>
      <View style={[styles.dot, { backgroundColor: colorsForStatus.text }]} />
      <Text style={[styles.label, { color: colorsForStatus.text }]}>{status === 'CLOSED' || status === 'UNAVAILABLE' ? 'Unavailable' : status === 'FULL' ? 'Full' : status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 6, gap: 5 },
  dot: { width: 6, height: 6, borderRadius: radius.full },
  label: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 10 },
});
