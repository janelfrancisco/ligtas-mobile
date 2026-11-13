import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { reportRoadConditions } from '@/services/reportPresentation';
import { colors, fontFamily, radius } from '@/theme';

export function RoadConditions(props: Parameters<typeof reportRoadConditions>[0]) {
  const { status, depth } = reportRoadConditions(props);
  const tone = status === 'Passable' ? { backgroundColor: '#EAF9EF', color: '#15803D' }
    : status === 'Limited Access' ? { backgroundColor: '#FFF4E5', color: '#B45309' }
    : status === 'Impassable' ? { backgroundColor: '#FDEEEE', color: colors.danger }
    : { backgroundColor: '#F1F5F9', color: colors.text.secondary };
  return <View style={styles.section}>
    <Text style={styles.title}>Road Conditions</Text>
    <View style={styles.row}><Text style={styles.label}>Road Status</Text><View style={[styles.badge, { backgroundColor: tone.backgroundColor }]}><Text style={[styles.value, { color: tone.color }]}>{status}</Text></View></View>
    <View style={styles.row}><Text style={styles.label}>Flood Depth</Text><Text style={[styles.value, styles.depth]}>{depth}</Text></View>
  </View>;
}
const styles = StyleSheet.create({
  section: { marginVertical: 12, padding: 12, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md, backgroundColor: colors.background.muted, gap: 10 },
  title: { fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 20, color: colors.text.primary },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  label: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19, color: colors.text.secondary },
  badge: { borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 4, maxWidth: '100%' },
  value: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 18, color: colors.text.primary },
  depth: { flexShrink: 1, textAlign: 'right' },
});
