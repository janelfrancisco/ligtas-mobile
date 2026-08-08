import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { VerificationBadge } from '@/components/reports/VerificationBadge';
import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';

export type FeedReport = { id: string; location: string; description: string; reporter: string; timestamp: string; verification: 'Verified' | 'Pending' | 'Rejected'; photoColor: string };
export function FeedCard({ location, description, reporter, timestamp, verification, photoColor }: FeedReport) {
  return <Pressable style={styles.card} onPress={() => {}}><View style={[styles.photo, { backgroundColor: photoColor }]}><Ionicons name="image-outline" size={28} color="rgba(255,255,255,0.9)" /></View><View style={styles.header}><View style={styles.location}><Ionicons name="location-outline" size={15} color={colors.primary} /><Text style={styles.locationText}>{location}</Text></View><VerificationBadge status={verification} /></View><Text style={styles.description}>{description}</Text><View style={styles.footer}><Text style={styles.meta}>By {reporter}</Text><Text style={styles.meta}>{timestamp}</Text></View></Pressable>;
}
const styles = StyleSheet.create({ card: { backgroundColor: colors.background.elevated, borderRadius: radius.md, overflow: 'hidden', ...shadows.sm }, photo: { height: 118, alignItems: 'center', justifyContent: 'center' }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: spacing.sm }, location: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 4 }, locationText: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, flex: 1, color: colors.text.primary }, description: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary, paddingHorizontal: spacing.md, marginTop: spacing.sm }, footer: { flexDirection: 'row', justifyContent: 'space-between', padding: spacing.md }, meta: { ...typography.styles.caption, fontSize: 13, lineHeight: 17, color: colors.text.disabled } });
