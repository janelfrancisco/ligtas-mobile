import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useEffect, useState } from 'react';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { BarangayOfficialHeader } from '@/components/layout/BarangayOfficialHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/contexts/NotificationsContext';
import { ToggleSettingRow } from '@/components/settings/SettingRow';
import { disablePushNotifications, getPushRegistrationState, registerForPushNotifications } from '@/services/pushNotifications';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export default function OfficialSettings() {
  const { language, setLanguage, t } = useLanguage();
  const { user } = useAuth();
  const { preferences, setPreference } = useNotifications();
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(true);
  const [pushStatus, setPushStatus] = useState('');

  useEffect(() => {
    let active = true;
    void getPushRegistrationState().then(state => {
      if (!active) return;
      setPushEnabled(state.enabled);
      setPushStatus(state.enabled ? 'This device is registered for push alerts.' : 'Push notifications are off.');
    }).catch((error: unknown) => {
      if (active) setPushStatus(error instanceof Error ? `Unable to check push notification status: ${error.message}` : 'Unable to check push notification status.');
    }).finally(() => { if (active) setPushBusy(false); });
    return () => { active = false; };
  }, [user?.id]);

  const toggleNotifications = async (enabled: boolean) => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      const result = enabled ? await registerForPushNotifications() : await disablePushNotifications();
      setPushEnabled(result.enabled);
      setPushStatus(result.enabled ? 'This device is registered for push alerts.' : result.message ?? 'Push notifications are off.');
    } catch (error) {
      setPushStatus(error instanceof Error ? `Unable to update notifications: ${error.message}` : 'Unable to update notifications. Check your connection and try again.');
    } finally { setPushBusy(false); }
  };

  return <ScreenContainer header={<BarangayOfficialHeader />} scrollable contentContainerStyle={styles.content}>
    <Text style={styles.title}>Settings</Text>
    <View style={styles.card}>
      <ToggleSettingRow icon="notifications-outline" label="Notifications" description={pushStatus} value={pushEnabled} disabled={pushBusy} onValueChange={toggleNotifications} />
      <View style={styles.divider} />
      <Text style={styles.preferencesTitle}>Notification Preferences</Text>
      <ToggleSettingRow icon="water-outline" label="Flood Alerts" value={preferences['Flood Alerts']} onValueChange={value => setPreference('Flood Alerts', value)} />
      <View style={styles.divider} />
      <ToggleSettingRow icon="document-text-outline" label="Report Updates" value={preferences['Report Updates']} onValueChange={value => setPreference('Report Updates', value)} />
      <View style={styles.divider} />
      <ToggleSettingRow icon="home-outline" label="Evacuation Updates" value={preferences['Evacuation Updates']} onValueChange={value => setPreference('Evacuation Updates', value)} />
    </View>
    <View style={styles.card}>
      <Text style={styles.label}>Language</Text>
      <View style={styles.options} accessibilityRole="radiogroup">
        {(['English', 'Filipino'] as const).map(option => <Pressable key={option} accessibilityRole="radio" accessibilityState={{ selected: language === option }} style={[styles.option, language === option && styles.active]} onPress={() => void setLanguage(option).catch(() => Alert.alert(t('Not saved'), t('Unable to save your language preference on this device.')))}><Text style={[styles.optionText, language === option && styles.activeText]}>{option}</Text></Pressable>)}
      </View>
    </View>
  </ScreenContainer>;
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: spacing.xl },
  title: { ...typography.styles.screenTitle, color: colors.text.primary, marginBottom: spacing.lg },
  card: { padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.background.default, marginBottom: spacing.lg },
  divider: { height: 1, backgroundColor: colors.border.default },
  preferencesTitle: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.text.secondary, marginTop: spacing.md, marginBottom: spacing.xs },
  label: { ...typography.styles.body, fontFamily: fontFamily.semibold, color: colors.text.primary, marginBottom: spacing.md },
  options: { flexDirection: 'row', gap: spacing.sm },
  option: { flex: 1, minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border.default, alignItems: 'center', justifyContent: 'center', padding: spacing.sm },
  active: { backgroundColor: '#EAF3FF', borderColor: colors.primary },
  optionText: { ...typography.styles.body, fontSize: 14, color: colors.text.secondary },
  activeText: { color: colors.primary, fontFamily: fontFamily.semibold },
});
