import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export type ReportType = 'flood' | 'road';
type Props = { type: ReportType; onPress: () => void };
const content = { flood: { title: 'Flooding', description: 'Report flood water levels in your area.', icon: 'water-outline' as const, tint: '#EAF3FF', color: colors.primary }, road: { title: 'Road Update', description: 'Report road passability and obstructions.', icon: 'trail-sign-outline' as const, tint: '#FFF1DF', color: '#EA580C' } };

export function ReportTypeCard({ type, onPress }: Props) {
  const item = content[type];
  return <Pressable style={[styles.card, { backgroundColor: item.tint, borderColor: type === 'flood' ? '#BFDBFE' : '#FED7AA' }]} onPress={onPress}><View style={[styles.icon, { backgroundColor: type === 'flood' ? '#D6E8FF' : '#FED7AA' }]}><Ionicons name={item.icon} size={23} color={item.color} /></View><View style={styles.content}><Text style={[styles.title, { color: item.color }]}>{item.title}</Text><Text style={styles.description}>{item.description}</Text></View></Pressable>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  icon: { width: 42, height: 42, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1 },
  title: { ...typography.styles.body, fontFamily: fontFamily.semibold },
  description: { ...typography.styles.caption, fontSize: 13, lineHeight: 17, color: colors.text.secondary, marginTop: 3 },
});
