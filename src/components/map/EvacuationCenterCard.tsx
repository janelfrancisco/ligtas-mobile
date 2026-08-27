import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export type EvacuationCenterStatus = 'OPEN' | 'FULL' | 'CLOSED';

export type EvacuationCenter = {
  id: string;
  name: string;
  occupancy: string;
  status: EvacuationCenterStatus;
  occupied: number;
  capacity: number;
  description: string;
  address: string;
  latitude?: number;
  longitude?: number;
};

type EvacuationCenterCardProps = EvacuationCenter & { onPress?: (center: EvacuationCenter) => void };

const statusColors: Record<EvacuationCenterStatus, { background: string; text: string }> = {
  OPEN: { background: '#EAF9EF', text: colors.success },
  FULL: { background: '#FDEEEE', text: colors.danger },
  CLOSED: { background: '#F3F4F6', text: colors.text.secondary },
};

export function EvacuationCenterCard({ id, name, occupancy, status, occupied, capacity, description, address, onPress }: EvacuationCenterCardProps) {
  const statusColor = statusColors[status];
  const content = (
    <>
      <View style={styles.textBlock}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={styles.occupancy}>Occupancy: {occupancy}</Text>
      </View>
      <View style={[styles.badge, { backgroundColor: statusColor.background }]}>
        <Text style={[styles.badgeText, { color: statusColor.text }]}>{status}</Text>
      </View>
    </>
  );

  return onPress ? (
    <Pressable style={styles.card} onPress={() => onPress({ id, name, occupancy, status, occupied, capacity, description, address })}>{content}</Pressable>
  ) : <View style={styles.card}>{content}</View>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, gap: spacing.sm },
  textBlock: { flex: 1 },
  name: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.primary },
  occupancy: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary, marginTop: 2 },
  badge: { borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  badgeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 10 },
});
