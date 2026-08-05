import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export type RoadStatus = 'PASSABLE' | 'LIMITED' | 'NOT PASSABLE';

export type Road = { id: string; name: string; description: string; status: RoadStatus };
type RoadCardProps = Road & { onPress?: (road: Road) => void };

const statusColors: Record<RoadStatus, { background: string; text: string }> = {
  PASSABLE: { background: '#EAF9EF', text: colors.success },
  LIMITED: { background: '#FFF4E5', text: '#D97706' },
  'NOT PASSABLE': { background: '#FDEEEE', text: colors.danger },
};

export function RoadCard({ id, name, description, status, onPress }: RoadCardProps) {
  const statusColor = statusColors[status];
  const content = (
    <>
      <View style={styles.textBlock}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={styles.description} numberOfLines={1}>{description}</Text>
      </View>
      <View style={[styles.badge, { backgroundColor: statusColor.background }]}>
        <Text style={[styles.badgeText, { color: statusColor.text }]}>{status}</Text>
      </View>
    </>
  );
  return onPress ? <Pressable style={styles.card} onPress={() => onPress({ id, name, description, status })}>{content}</Pressable> : <View style={styles.card}>{content}</View>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: spacing.sm },
  textBlock: { flex: 1 },
  name: { ...typography.styles.body, fontFamily: fontFamily.semibold, color: colors.text.primary },
  description: { ...typography.styles.caption, color: colors.text.secondary, marginTop: 2 },
  badge: { borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  badgeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 9 },
});
