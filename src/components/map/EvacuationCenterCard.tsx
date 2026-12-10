import { centerStatusLabel, type OccupancySummary } from '@/services/evacuationCenterMetrics';
import { LocationText } from '@/components/common/LocationText';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export type EvacuationCenterStatus = 'OPEN' | 'NEARLY FULL' | 'FULL' | 'CLOSED' | 'UNAVAILABLE';

export type EvacuationCenter = {
  id: string;
  displayId?: string;
  name: string;
  occupancy: string;
  status: EvacuationCenterStatus;
  occupied: number;
  attendanceRevision?: string;
  capacity: number;
  availableSpace?: number;
  occupancySummary?: OccupancySummary;
  barangay?: string;
  facilities?: string[];
  contactPerson?: string;
  contactNumber?: string;
  deactivationReason?: string;
  description: string;
  address: string;
  latitude?: number;
  longitude?: number;
};

type EvacuationCenterCardProps = EvacuationCenter & { onPress?: (center: EvacuationCenter) => void };

const statusColors: Record<EvacuationCenterStatus, { background: string; text: string }> = {
  OPEN: { background: '#EAF9EF', text: colors.success },
  'NEARLY FULL': { background: '#FFF4E5', text: '#B45309' },
  FULL: { background: '#FDEEEE', text: colors.danger },
  CLOSED: { background: '#F3F4F6', text: colors.text.secondary },
  UNAVAILABLE: { background: '#F3F4F6', text: colors.text.secondary },
};

export function EvacuationCenterCard({ id, displayId, name, occupancy, status, occupied, capacity, availableSpace, occupancySummary, barangay, facilities, contactPerson, contactNumber, deactivationReason, description, address, latitude, longitude, onPress }: EvacuationCenterCardProps) {
  const statusColor = statusColors[status];
  const content = (
    <>
      <View style={styles.textBlock}>
        <LocationText style={styles.name} numberOfLines={1} value={name} />
        <Text style={styles.recordId}>{displayId || id}</Text>
        <Text style={styles.occupancy}>Occupancy: {occupancy}</Text>
        {(!Number.isFinite(latitude) || !Number.isFinite(longitude)) ? <Text style={styles.occupancy}>Map location not available yet</Text> : null}
      </View>
      <View style={[styles.badge, { backgroundColor: statusColor.background }]}>
        <Text style={[styles.badgeText, { color: statusColor.text }]}>{centerStatusLabel(status)}</Text>
      </View>
    </>
  );

  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${displayId || id}, ${centerStatusLabel(status)}, occupancy ${occupancy}`} style={({ pressed }) => [styles.card, pressed && { opacity: 0.65 }]} onPress={() => onPress({ id, displayId, name, occupancy, status, occupied, capacity, availableSpace, occupancySummary, barangay, facilities, contactPerson, contactNumber, deactivationReason, description, address, latitude, longitude })}>{content}</Pressable>
  ) : <View style={styles.card}>{content}</View>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.border.default, gap: spacing.sm },
  textBlock: { flex: 1 },
  name: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.primary },
  recordId: { ...typography.styles.caption, fontSize: 11, lineHeight: 16, color: colors.text.secondary, marginTop: 1 },
  occupancy: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary, marginTop: 2 },
  badge: { borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  badgeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 10 },
});
