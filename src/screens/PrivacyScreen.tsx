import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { colors, fontFamily, spacing, typography } from '@/theme';

const sections = [
  ['Information We Collect', 'LigTAS may collect the account and contact details you provide, along with information included in reports you submit.'],
  ['How Information Is Used', 'Information is used to provide the app experience, support resident updates, and help improve LigTAS.'],
  ['Location Information', 'Location information is only used when you choose to provide it for relevant app features or reports.'],
  ['Reported Photos and Information', 'Photos and details attached to reports may be reviewed to help understand the reported flood or road condition.'],
  ['Data Security', 'This project protects account access and saved information according to each user role.'],
  ['User Rights', 'You can review and update the information shown in your profile and choose which local notification preferences are enabled.'],
] as const;

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  return <ScreenContainer scrollable contentContainerStyle={[styles.content, { paddingTop: spacing.md + (Platform.OS === 'android' ? insets.top : 0) }]} backgroundColor={colors.background.default}><View style={styles.inner}>
    <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/register')} style={{ minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', marginBottom: spacing.sm }}><Ionicons name="arrow-back" size={24} color={colors.text.primary} /></Pressable>
    <Text style={styles.title}>Privacy Policy</Text><Text style={styles.subtitle}>A simple overview of how LigTAS handles information.</Text>
    <BaseCard>{sections.map(([title, body], index) => <View key={title} style={[styles.section, index < sections.length - 1 && styles.sectionDivider]}><Text style={styles.sectionTitle}>{title}</Text><Text style={styles.body}>{body}</Text></View>)}</BaseCard>
  </View></ScreenContainer>;
}

const styles = StyleSheet.create({ content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.xl }, inner: { width: '100%', maxWidth: 560, alignSelf: 'center' }, title: { ...typography.styles.screenTitle, color: colors.text.primary }, subtitle: { ...typography.styles.caption, color: colors.text.secondary, marginTop: spacing.xs, marginBottom: spacing.lg }, section: { paddingVertical: spacing.md }, sectionDivider: { borderBottomWidth: 1, borderBottomColor: colors.border.default }, sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: colors.text.primary, marginBottom: spacing.xs }, body: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.secondary } });
