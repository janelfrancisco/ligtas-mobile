import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useScreenBottomSafeArea } from '@/components/layout/useScreenBottomSafeArea';
import { SettingLinkRow, ToggleSettingRow } from '@/components/settings/SettingRow';
import { SettingSection } from '@/components/settings/SettingSection';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useNotifications, type NotificationPreference } from '@/contexts/NotificationsContext';
import { disablePushNotifications, getPushRegistrationState, registerForPushNotifications } from '@/services/pushNotifications';
import { pushErrorDiagnostic, pushErrorMessage } from '@/services/pushNotificationRegistration';
import { SyncStatus } from '@/components/common/SyncStatus';
import { reportBarangayLabel } from '@/services/reportPresentation';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

const preferenceIcons = {
  'Flood Alerts': 'water-outline',
  'Evacuation Updates': 'home-outline',
  'Report Updates': 'document-text-outline',
  'Household Updates': 'people-outline',
} as const;

export default function SettingsScreen() {
  const bottomSafeArea = useScreenBottomSafeArea();
  const { user, signOut } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { preferences, setPreference, markAllAsRead, unreadCount } = useNotifications();
  const [loggingOut, setLoggingOut] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushStatus, setPushStatus] = useState('Push notifications are off.');
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    getPushRegistrationState()
      .then((state) => {
        setPushEnabled(state.enabled);
        setPushStatus(state.enabled ? 'This device is registered for push alerts.' : 'Push notifications are off.');
      })
      .catch((error) => {
        setPushEnabled(false);
        setPushStatus(pushErrorMessage(error));
      });
  }, [user?.id]);

  const chooseLanguage = (nextLanguage: 'English' | 'Filipino') => {
    void setLanguage(nextLanguage).catch(() => Alert.alert(t('Not saved'), t('Unable to save your language preference on this device.')));
  };

  const confirmLogout = () => {
    Alert.alert(t('Log out?'), t('You will need to log in again to submit reports and view your account.'), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Log Out'),
        style: 'destructive',
        onPress: async () => {
          if (loggingOut) return;
          setLoggingOut(true);
          try { await signOut(); router.replace('/'); }
          catch (error) { Alert.alert(t('Logout failed'), error instanceof Error ? t(error.message) : t('Please try again.')); }
          finally { setLoggingOut(false); }
        },
      },
    ]);
  };

  const togglePushNotifications = async (enabled: boolean) => {
    if (pushBusy) return;
    setPushBusy(true);
    setPushStatus(enabled ? 'Requesting notification permission...' : 'Turning push notifications off...');

    try {
      const result = enabled ? await registerForPushNotifications() : await disablePushNotifications();
      setPushEnabled(result.enabled);
      setPushStatus(result.enabled ? 'This device is registered for push alerts.' : 'Push notifications are off.');
    } catch (error) {
      console.warn('Push registration failed.', pushErrorDiagnostic(error));
      setPushStatus(pushErrorMessage(error));
    }
    finally { setPushBusy(false); }
  };

  return (
    <ScreenContainer bottomSafeArea={bottomSafeArea} header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.default}>
      <View style={styles.inner}>
        <Text style={styles.title}>Settings</Text>
        <SyncStatus />

        <SettingSection title="Account">
          <View style={styles.accountSummary}>
            <Text style={styles.accountName}>{user?.name ?? 'Guest'}</Text>
            <Text style={styles.accountMeta}>{user?.phone ?? user?.email ?? 'Not signed in'}</Text>
            {user?.barangayId ? <Text style={styles.accountMeta}>Barangay: {reportBarangayLabel(user.barangayId)}</Text> : null}
          </View>
          <View style={styles.divider} />
          <SettingLinkRow icon="person-outline" label="Edit Profile" description="Update your name, barangay, address, and contact details." onPress={() => router.push('/profile')} />
          <View style={styles.divider} />
          <SettingLinkRow icon="home-outline" label="Household Profile" description={user?.householdId ? 'View your household details and reference number.' : 'Create or update your household record.'} onPress={() => router.push('/household')} />
          <View style={styles.divider} />
          <SettingLinkRow icon="lock-closed-outline" label="Change Password" description="Update your password or connect a recovery email." onPress={() => router.push('/reset-password')} />
        </SettingSection>

        <SettingSection title="Notifications">
          <ToggleSettingRow
            icon="notifications-outline"
            label={pushBusy ? 'Updating Push Notifications...' : 'Push Notifications'}
            description={pushStatus}
            value={pushEnabled}
            onValueChange={togglePushNotifications}
          />
          <View style={styles.divider} />
          <Text style={styles.preferenceTitle}>Notification Preferences</Text>
          {(Object.keys(preferences) as NotificationPreference[]).map((preference, index) => (
            <View key={preference}>
              <ToggleSettingRow
                icon={preferenceIcons[preference]}
                label={preference}
                value={preferences[preference]}
                onValueChange={(value) => setPreference(preference, value)}
              />
              {index < 3 ? <View style={styles.divider} /> : null}
            </View>
          ))}
          <View style={styles.divider} />
          <SettingLinkRow
            icon="checkmark-done-outline"
            label="Mark Notifications as Read"
            description={unreadCount ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}` : 'No unread notifications'}
            onPress={markAllAsRead}
          />
        </SettingSection>

        <SettingSection title="Language">
          <Text style={styles.languageHint}>Choose your preferred language.</Text>
          <View style={styles.languageRow}>
            {(['English', 'Filipino'] as const).map((option) => (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected: language === option }}
                onPress={() => chooseLanguage(option)}
                style={[styles.languageOption, language === option && styles.languageOptionSelected]}
              >
                <View style={[styles.radio, language === option && styles.radioSelected]}>
                  {language === option ? <View style={styles.radioDot} /> : null}
                </View>
                <Text style={[styles.languageText, language === option && styles.languageTextSelected]}>{option}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.languageNote}>Saved on this device. Screen labels and guidance use your selected language.</Text>
        </SettingSection>

        <SettingSection title="App">
          <SettingLinkRow icon="information-circle-outline" label="About LigTAS" onPress={() => router.push('/about' as Href)} />
          <View style={styles.divider} />
          <SettingLinkRow icon="shield-checkmark-outline" label="Privacy Policy" onPress={() => router.push('/privacy')} />
          <View style={styles.divider} />
          <SettingLinkRow icon="document-text-outline" label="Terms & Conditions" onPress={() => router.push('/terms')} />
          <View style={styles.divider} />
          <SettingLinkRow icon="log-out-outline" label={loggingOut ? 'Logging Out...' : 'Log Out'} onPress={confirmLogout} />
        </SettingSection>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.xl },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { ...typography.styles.screenTitle, color: colors.text.primary, marginBottom: spacing.lg },
  accountSummary: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  accountName: { ...typography.styles.body, fontFamily: fontFamily.bold, color: colors.text.primary },
  accountMeta: { ...typography.styles.caption, color: colors.text.secondary, marginTop: 2 },
  divider: { height: 1, backgroundColor: colors.border.default, marginLeft: 48 },
  preferenceTitle: { ...typography.styles.caption, fontFamily: fontFamily.medium, color: colors.text.secondary, paddingTop: spacing.sm, paddingHorizontal: spacing.md },
  languageHint: { ...typography.styles.caption, color: colors.text.secondary, paddingTop: spacing.sm, paddingHorizontal: spacing.md },
  languageRow: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md },
  languageOption: { flex: 1, minHeight: 46, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  languageOptionSelected: { borderColor: colors.primary, backgroundColor: '#F5F9FF' },
  radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: colors.text.disabled, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: colors.primary },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  languageText: { ...typography.styles.button, color: colors.text.secondary },
  languageTextSelected: { color: colors.primary },
  languageNote: { ...typography.styles.caption, color: colors.text.disabled, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
});
