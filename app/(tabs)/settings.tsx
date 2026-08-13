import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SettingLinkRow, ToggleSettingRow } from '@/components/settings/SettingRow';
import { SettingSection } from '@/components/settings/SettingSection';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type Preference = 'Flood Alerts' | 'Evacuation Updates' | 'Report Updates' | 'Household Updates';

const preferenceIcons = { 'Flood Alerts': 'water-outline', 'Evacuation Updates': 'home-outline', 'Report Updates': 'document-text-outline', 'Household Updates': 'people-outline' } as const;

export default function SettingsScreen() {
  const [preferences, setPreferences] = useState<Record<Preference, boolean>>({ 'Flood Alerts': true, 'Evacuation Updates': true, 'Report Updates': true, 'Household Updates': true });
  const [language, setLanguage] = useState<'English' | 'Filipino'>('English');
  const setPreference = (preference: Preference, value: boolean) => setPreferences((current) => ({ ...current, [preference]: value }));

  return <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.default}><View style={styles.inner}>
    <Text style={styles.title}>Settings</Text>
    <SettingSection title="Account">
      <SettingLinkRow icon="person-outline" label="Edit Profile" onPress={() => router.push('/profile')} />
      <View style={styles.divider} />
      <SettingLinkRow icon="lock-closed-outline" label="Change Password" onPress={() => router.push('/reset-password')} />
    </SettingSection>
    <SettingSection title="Notifications">
      <Text style={styles.preferenceTitle}>Notification Preferences</Text>
      {(Object.keys(preferences) as Preference[]).map((preference, index) => <View key={preference}><ToggleSettingRow icon={preferenceIcons[preference]} label={preference} value={preferences[preference]} onValueChange={(value) => setPreference(preference, value)} />{index < 3 ? <View style={styles.divider} /> : null}</View>)}
    </SettingSection>
    <SettingSection title="Language">
      <Text style={styles.languageHint}>Choose your preferred language.</Text>
      <View style={styles.languageRow}>{(['English', 'Filipino'] as const).map((option) => <Pressable key={option} accessibilityRole="radio" accessibilityState={{ selected: language === option }} onPress={() => setLanguage(option)} style={[styles.languageOption, language === option && styles.languageOptionSelected]}><View style={[styles.radio, language === option && styles.radioSelected]}>{language === option ? <View style={styles.radioDot} /> : null}</View><Text style={[styles.languageText, language === option && styles.languageTextSelected]}>{option}</Text></Pressable>)}</View>
    </SettingSection>
    <SettingSection title="App">
      <SettingLinkRow icon="information-circle-outline" label="About LigTAS" onPress={() => router.push('/about' as Href)} />
      <View style={styles.divider} />
      <SettingLinkRow icon="shield-checkmark-outline" label="Privacy Policy" onPress={() => router.push('/privacy')} />
      <View style={styles.divider} />
      <SettingLinkRow icon="document-text-outline" label="Terms & Conditions" onPress={() => router.push('/terms')} />
    </SettingSection>
  </View></ScreenContainer>;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.xl }, inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 23, lineHeight: 30, color: colors.text.primary, marginBottom: spacing.lg },
  divider: { height: 1, backgroundColor: colors.border.default, marginLeft: 48 }, preferenceTitle: { ...typography.styles.caption, fontFamily: fontFamily.medium, color: colors.text.secondary, paddingTop: spacing.sm, paddingHorizontal: spacing.md },
  languageHint: { ...typography.styles.caption, color: colors.text.secondary, paddingTop: spacing.sm, paddingHorizontal: spacing.md }, languageRow: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  languageOption: { flex: 1, minHeight: 46, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm }, languageOptionSelected: { borderColor: colors.primary, backgroundColor: '#F5F9FF' },
  radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: colors.text.disabled, alignItems: 'center', justifyContent: 'center' }, radioSelected: { borderColor: colors.primary }, radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  languageText: { ...typography.styles.button, color: colors.text.secondary }, languageTextSelected: { color: colors.primary },
});
