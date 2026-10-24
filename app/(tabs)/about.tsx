import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { colors, fontFamily, spacing, typography } from '@/theme';

export default function AboutScreen({ header }: { header?: ReactNode } = {}) {
  return <ScreenContainer header={header ?? <AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.default}><View style={styles.inner}>
    <Text style={styles.title}>About LigTAS</Text>
    <BaseCard style={styles.hero}><View style={styles.logo}><Ionicons name="shield-checkmark" size={32} color={colors.text.inverse} /></View><Text style={styles.appName}>LigTAS</Text><Text style={styles.tagline}>Flood Alert & Emergency Response</Text></BaseCard>
    <BaseCard style={styles.card}><Text style={styles.description}>An emergency preparedness and flood information system designed to help residents stay informed, prepared, and connected during flood situations.</Text></BaseCard>
    <BaseCard style={styles.card}><InfoRow label="App Version" value="1.0.0" /><View style={styles.divider} /><InfoRow label="Development" value="LigTAS Capstone Project" /></BaseCard>
  </View></ScreenContainer>;
}

function InfoRow({ label, value }: { label: string; value: string }) { return <View style={styles.infoRow}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>; }

const styles = StyleSheet.create({ content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.xl }, inner: { width: '100%', maxWidth: 560, alignSelf: 'center' }, title: { ...typography.styles.screenTitle, color: colors.text.primary, marginBottom: spacing.lg }, hero: { alignItems: 'center', paddingVertical: spacing.xl, marginBottom: spacing.md }, logo: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, marginBottom: spacing.md }, appName: { ...typography.styles.title, fontFamily: fontFamily.bold, color: colors.text.primary }, tagline: { ...typography.styles.body, color: colors.text.secondary, textAlign: 'center', marginTop: spacing.xs }, card: { marginBottom: spacing.md }, description: { ...typography.styles.body, color: colors.text.secondary, lineHeight: 24 }, infoRow: { paddingVertical: spacing.sm }, infoLabel: { ...typography.styles.caption, color: colors.text.secondary }, infoValue: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 15, lineHeight: 21, color: colors.text.primary, marginTop: 3 }, divider: { height: 1, backgroundColor: colors.border.default } });
