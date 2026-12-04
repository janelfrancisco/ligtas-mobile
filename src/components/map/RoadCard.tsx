import { LocationText } from '@/components/common/LocationText';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, spacing, typography } from '@/theme';
import { roadStatusColors, type RoadStatus } from './mapStatusColors';
import type { Coordinate } from '@/services/floodCoverage';

export type { RoadStatus } from './mapStatusColors';

export type Road = {
  id: string;
  name: string;
  description: string;
  status: RoadStatus;
  reason?: string;
  lastUpdated: string;
  location: string;
  latitude?: number;
  longitude?: number;
  affectedEnd?: { latitude: number; longitude: number };
  path?: { latitude: number; longitude: number }[];
  floodPaths?: Coordinate[][];
  roadId?: string;
  roadName?: string;
  waterLevel?: string;
  createdAt?: number;
  reportId?: string; reporter?: string; barangay?: string; severity?: string; reviewStatus?: string; reportedAt?: string; photos?: string[];
};
type RoadCardProps = Road & { onPress?: (road: Road) => void };

const statusColors: Record<RoadStatus, { background: string; text: string }> = {
  FLOODED: { background: '#E0F2FE', text: '#0284c7' },
  PASSABLE: { background: '#EAF9EF', text: roadStatusColors.PASSABLE },
  LIMITED: { background: '#FFF4E5', text: roadStatusColors.LIMITED },
  'NOT PASSABLE': { background: '#FDEEEE', text: roadStatusColors['NOT PASSABLE'] },
};

export function RoadCard({ id, name, description, status, reason, lastUpdated, location, latitude, longitude, path, onPress, ...metadata }: RoadCardProps) {
  const statusColor = statusColors[status];
  const content = (
    <>
      <View style={styles.textBlock}>
        <LocationText style={styles.name} numberOfLines={1} value={name} />
        <Text style={styles.description} numberOfLines={1}>{description}</Text>
        <Text style={styles.updated} numberOfLines={1}>Updated {lastUpdated}</Text>
        {!path || path.length < 2 ? <Text style={styles.updated}>Road segment not mapped yet</Text> : null}
      </View>
      <View style={[styles.badge, { backgroundColor: statusColor.background }]}>
        <Text style={[styles.badgeText, { color: statusColor.text }]}>{status}</Text>
      </View>
    </>
  );
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${status}`} style={({ pressed }) => [styles.card, pressed && { opacity: 0.65 }]} onPress={() => onPress({ ...metadata,id, name, description, status, reason, lastUpdated, location, latitude, longitude, path })}>{content}</Pressable> : <View style={styles.card}>{content}</View>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.border.default, gap: spacing.sm },
  textBlock: { flex: 1 },
  name: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.primary },
  description: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary, marginTop: 2 },
  updated: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.text.disabled, marginTop: 1 },
  badge: { borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  badgeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 9 },
});
