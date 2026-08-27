import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, spacing, typography } from '@/theme';
import { roadStatusColors, type RoadStatus } from './mapStatusColors';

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
  path?: Array<{ latitude: number; longitude: number }>;
};
type RoadCardProps = Road & { onPress?: (road: Road) => void };

const statusColors: Record<RoadStatus, { background: string; text: string }> = {
  PASSABLE: { background: '#EAF9EF', text: roadStatusColors.PASSABLE },
  LIMITED: { background: '#FFF4E5', text: roadStatusColors.LIMITED },
  'NOT PASSABLE': { background: '#FDEEEE', text: roadStatusColors['NOT PASSABLE'] },
};

export function RoadCard({ id, name, description, status, reason, lastUpdated, location, latitude, longitude, path, onPress }: RoadCardProps) {
  const statusColor = statusColors[status];
  const content = (
    <>
      <View style={styles.textBlock}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={styles.description} numberOfLines={1}>{description}</Text>
        <Text style={styles.updated} numberOfLines={1}>Updated {lastUpdated}</Text>
      </View>
      <View style={[styles.badge, { backgroundColor: statusColor.background }]}>
        <Text style={[styles.badgeText, { color: statusColor.text }]}>{status}</Text>
      </View>
    </>
  );
  return onPress ? <Pressable style={styles.card} onPress={() => onPress({ id, name, description, status, reason, lastUpdated, location, latitude, longitude, path })}>{content}</Pressable> : <View style={styles.card}>{content}</View>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, gap: spacing.sm },
  textBlock: { flex: 1 },
  name: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.primary },
  description: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary, marginTop: 2 },
  updated: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.text.disabled, marginTop: 1 },
  badge: { borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  badgeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 9 },
});
