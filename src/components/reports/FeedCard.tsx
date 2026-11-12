import { WaterLevelBadge } from './WaterLevelBadge';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { VerificationBadge } from '@/components/reports/VerificationBadge';
import { reportLocationLabel } from '@/services/reportPresentation';
import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';

export type FeedReport = { id: string; displayId?: string; location: string; description: string; reporter: string; timestamp: string; verification: 'Verified' | 'Pending' | 'Rejected'; photoColor: string; photoUrl?: string; waterLevel?: string };
export function FeedCard({ id, displayId, location, description, reporter, timestamp, verification, photoColor, photoUrl, waterLevel }: FeedReport) {
  return <Pressable style={styles.card} onPress={() => router.push({ pathname: '/report-details', params: { reportId: id } })}><View style={[styles.photo, { backgroundColor: photoColor }]}>{photoUrl ? <Image source={{ uri: photoUrl }} style={styles.photoImage} resizeMode="contain" /> : <Ionicons name="image-outline" size={28} color="rgba(255,255,255,0.9)" />}</View><View style={styles.header}><View style={styles.location}><Text style={styles.locationText}>{reportLocationLabel(location)}</Text></View><VerificationBadge status={verification} /></View><Text style={styles.recordId}>{displayId ?? 'Reference pending'}</Text><View style={{ paddingHorizontal: spacing.md }}><WaterLevelBadge level={waterLevel} /></View><Text style={styles.description}>{description}</Text><View style={styles.footer}><Text style={styles.meta}>By {reporter}</Text><Text style={styles.meta}>{timestamp}</Text></View></Pressable>;
}
const styles = StyleSheet.create({ card: { backgroundColor: colors.background.elevated, borderRadius: radius.md, overflow: 'hidden', ...shadows.sm }, photo: { height: 118, alignItems: 'center', justifyContent: 'center' }, photoImage: { width: '100%', height: 118 }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm }, location: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 4 }, locationText: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, flex: 1, color: colors.text.primary }, recordId: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 11, color: colors.text.disabled, paddingHorizontal: spacing.md, marginTop: 4 }, description: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary, paddingHorizontal: spacing.md, marginTop: spacing.sm }, footer: { flexDirection: 'row', justifyContent: 'space-between', padding: spacing.md }, meta: { ...typography.styles.caption, fontSize: 13, lineHeight: 17, color: colors.text.disabled } });
