import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { colors, fontFamily, spacing, typography } from '@/theme';

const sections = [
  ['Use of the Application', 'Use LigTAS responsibly as a flood preparedness and community information tool.'],
  ['User-Submitted Reports', 'Submit reports that are accurate and made in good faith. Do not submit misleading, harmful, or unrelated information.'],
  ['Emergency Information', 'LigTAS does not replace emergency services. Contact the appropriate local authority for urgent emergencies.'],
  ['Accuracy of Information', 'Information may change and may not always be complete or current. Verify important emergency information with official sources.'],
  ['Acceptable Use', 'Do not use the app to harass others, disrupt service, or upload unlawful or inappropriate content.'],
  ['Limitation of Responsibility', 'LigTAS is provided as a project application. The project team is not responsible for decisions made solely from app information.'],
] as const;

export default function TermsScreen() {
  const insets = useSafeAreaInsets();
  return <ScreenContainer scrollable contentContainerStyle={[styles.content, { paddingTop: spacing.md + (Platform.OS === 'android' ? insets.top : 0) }]} backgroundColor={colors.background.default}><View style={styles.inner}>
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/register')} style={{ minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', marginBottom: spacing.sm }}><Ionicons name="arrow-back" size={24} color={colors.text.primary} /></Pressable>
    <Text style={styles.title}>Terms & Conditions</Text><Text style={styles.subtitle}>Guidelines for using the LigTAS application.</Text>
    <BaseCard>{sections.map(([title, body], index) => <View key={title} style={[styles.section, index < sections.length - 1 && styles.sectionDivider]}><Text style={styles.sectionTitle}>{title}</Text><Text style={styles.body}>{body}</Text></View>)}</BaseCard>
  </View></ScreenContainer>;
}

const styles = StyleSheet.create({ content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.xl }, inner: { width: '100%', maxWidth: 560, alignSelf: 'center' }, title: { ...typography.styles.screenTitle, color: colors.text.primary }, subtitle: { ...typography.styles.caption, color: colors.text.secondary, marginTop: spacing.xs, marginBottom: spacing.lg }, section: { paddingVertical: spacing.md }, sectionDivider: { borderBottomWidth: 1, borderBottomColor: colors.border.default }, sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: colors.text.primary, marginBottom: spacing.xs }, body: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.secondary } });
