import { CompactAlertCard } from '@/components/alerts/CompactAlertCard';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AppHeader } from '@/components/layout/AppHeader';
import { useNotifications } from '@/contexts/NotificationsContext';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { watchEmergencyAlerts, type EmergencyAlert } from '@/services/emergency';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export default function EmergencyAlerts() {
  const { isRead, markAsRead } = useNotifications();
  const [alerts, setAlerts] = useState<EmergencyAlert[]>([]);
  const [error, setError] = useState('');

  useEffect(() => watchEmergencyAlerts(setAlerts, () => setError('Unable to load emergency alerts.')), []);

  return (
    <ScreenContainer bottomSafeArea={false} header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor="#FFF">
      <View style={styles.inner}>
        <Text style={styles.title}>Critical Alerts</Text>
        {alerts.length ? alerts.map((alert) => (
          <CompactAlertCard key={alert.id} title={alert.title} description={alert.description} category="Critical" timestamp={alert.timestamp} source={alert.source} tone="critical" unread={!isRead(`alert:${alert.id}`)} onPress={() => { markAsRead(`alert:${alert.id}`); router.push({ pathname: '/alert-details', params: { alertId: alert.id } }); }} />
        )) : <Text style={styles.empty}>{error || 'No active emergency alerts found.'}</Text>}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.xl },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { ...typography.styles.screenTitle, color: colors.text.primary, marginBottom: spacing.lg },
  subtitle: { ...typography.styles.caption, color: colors.text.secondary, marginTop: 4, marginBottom: spacing.lg },
  card: { borderWidth: 1, borderColor: '#F4D4D4', backgroundColor: '#FFF9F9', borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FDEEEE', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  cardTitle: { ...typography.styles.body, fontFamily: fontFamily.bold, color: colors.text.primary },
  description: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.secondary, marginTop: 4 },
  meta: { ...typography.styles.caption, color: colors.text.disabled, marginTop: spacing.sm },
  button: { backgroundColor: '#DC2626', paddingVertical: 11, borderRadius: radius.md, alignItems: 'center', marginTop: spacing.md },
  buttonText: { ...typography.styles.button, color: '#FFF' },
  empty: { ...typography.styles.body, color: colors.text.secondary, textAlign: 'center', paddingVertical: spacing.xl },
});
