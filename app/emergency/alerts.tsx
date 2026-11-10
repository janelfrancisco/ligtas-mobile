import { ExpandableAlertMessage } from '@/components/alerts/ExpandableAlertMessage';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { watchEmergencyAlerts, type EmergencyAlert } from '@/services/emergency';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export default function EmergencyAlerts() {
  const [alerts, setAlerts] = useState<EmergencyAlert[]>([]);
  const [error, setError] = useState('');

  useEffect(() => watchEmergencyAlerts(setAlerts, () => setError('Unable to load emergency alerts.')), []);

  return (
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor="#FFF">
      <View style={styles.inner}>
        <Text style={styles.title}>Critical Alerts</Text>
        {alerts.length ? alerts.map((alert) => (
          <View key={alert.id} style={styles.card}>
            <View style={styles.icon}><Ionicons name="warning" size={22} color="#DC2626" /></View>
            <Text style={styles.cardTitle}>{alert.title}</Text>
            <ExpandableAlertMessage style={styles.description} message={alert.description} />
            <Text style={styles.meta}>{alert.source}  •  {alert.timestamp}</Text>
            <Pressable onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(alert.locationQuery)}`)} style={styles.button}>
              <Text style={styles.buttonText}>Navigate Now</Text>
            </Pressable>
          </View>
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
