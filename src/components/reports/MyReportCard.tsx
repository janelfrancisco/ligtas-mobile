import { OfficialReportBadge } from './OfficialReportBadge';
import { WaterLevelBadge } from './WaterLevelBadge';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { VerificationBadge, type VerificationStatus } from '@/components/reports/VerificationBadge';
import { reportLocationLabel } from '@/services/reportPresentation';
import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';

export type MyReport = { id: string; displayId?: string; type: 'Flooding' | 'Road Update'; verification: VerificationStatus; location: string; date: string; description: string; photoColor: string; photoUrl?: string; submittedByOfficial?: boolean; waterLevel?: string };
export function MyReportCard({ id, type, verification, location, date, description, photoColor, photoUrl, submittedByOfficial, waterLevel }: MyReport) {
  return <Pressable style={styles.card} onPress={() => router.push({ pathname: '/report-details', params: { reportId: id } })}><View style={[styles.preview, { backgroundColor: photoColor }]}>{photoUrl ? <Image source={{ uri: photoUrl }} style={styles.previewImage} resizeMode="contain" /> : <Ionicons name="image-outline" size={23} color="rgba(255,255,255,0.9)" />}</View><View style={styles.content}><View style={styles.header}><View style={[styles.type, { backgroundColor: type === 'Flooding' ? '#EAF3FF' : '#FFF1DF' }]}><Text style={[styles.typeText, { color: type === 'Flooding' ? colors.primary : '#EA580C' }]}>{type}</Text></View><OfficialReportBadge official={submittedByOfficial} /><VerificationBadge status={verification} /></View><Text style={styles.location}>{reportLocationLabel(location)}</Text><WaterLevelBadge level={waterLevel} /><Text style={styles.description} numberOfLines={2}>{description}</Text><Text style={styles.date}>{date}</Text></View></Pressable>;
}
const styles = StyleSheet.create({ card: { flexDirection: 'row', gap: spacing.sm, backgroundColor: colors.background.elevated, borderRadius: radius.md, padding: spacing.sm, ...shadows.sm }, preview: { width: 82, height: 92, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, previewImage: { width: 82, height: 92 }, content: { flex: 1 }, header: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.xs }, type: { borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 5 }, typeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 11, lineHeight: 15 }, location: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 20, color: colors.text.primary, marginTop: 6 }, description: { ...typography.styles.caption, fontSize: 14, lineHeight: 19, color: colors.text.secondary, marginTop: 3 }, date: { ...typography.styles.caption, fontSize: 13, lineHeight: 17, color: colors.text.disabled, marginTop: 5 } });
