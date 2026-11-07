import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AlertStatusBadge, type AlertStatus } from '@/components/alerts/AlertStatusBadge';
import { InfoRow } from '@/components/alerts/InfoRow';
import { RecommendationCard } from '@/components/alerts/RecommendationCard';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { BaseCard } from '@/components/cards/BaseCard';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { getAlertDetails } from '@/services/alerts';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type AlertDetails = {
  id: string;
  severity: 'Critical' | 'Weather' | 'Community';
  title: string;
  issuedBy: string;
  timestamp: string;
  description: string;
  affectedAreas: string[];
  recommendations: string[];
  status: AlertStatus;
};

const severityStyles = {
  Critical: { backgroundColor: '#FDEEEE', color: colors.danger },
  Weather: { backgroundColor: '#FFF4E5', color: '#D97706' },
  Community: { backgroundColor: '#EAF3FF', color: colors.primary },
} as const;

export function AlertDetailsScreen() {
  const { alertId } = useLocalSearchParams<{ alertId?: string }>();
  const [alert, setAlert] = useState<AlertDetails | null>(null);
  const [loadingText, setLoadingText] = useState('Loading alert...');

  const shareAlert = async () => {
    if (!alert) return;
    const affectedAreas = alert.affectedAreas.length ? alert.affectedAreas.join(', ') : 'Balagtas, Bulacan';
    const recommendations = alert.recommendations.length
      ? `\n\nRecommended actions:\n${alert.recommendations.map((item) => `• ${item}`).join('\n')}`
      : '';
    const message = [
      `LIGTAS ALERT: ${alert.title}`,
      `Severity: ${alert.severity}`,
      `Status: ${alert.status}`,
      `Affected area${alert.affectedAreas.length === 1 ? '' : 's'}: ${affectedAreas}`,
      `Issued: ${alert.timestamp}`,
      `Issued by: ${alert.issuedBy}`,
      '',
      alert.description,
      recommendations,
      '',
      'Follow official LigTAS and LGU/MDRRMO updates.',
    ].filter(Boolean).join('\n');

    try {
      await Share.share({ title: alert.title, message });
    } catch {
      // The platform share sheet can be unavailable on restricted devices.
    }
  };

  useEffect(() => {
    let mounted = true;
    if (typeof alertId !== 'string') {
      setLoadingText('No alert selected.');
      return;
    }

    getAlertDetails(alertId)
      .then((nextAlert) => {
        if (!mounted) return;
        setAlert(nextAlert);
        if (!nextAlert) setLoadingText('Alert not found.');
      })
      .catch(() => {
        if (mounted) setLoadingText('Unable to load alert.');
      });

    return () => { mounted = false; };
  }, [alertId]);

  return (
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.default}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
        <Ionicons name="arrow-back" size={21} color={colors.primary} />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      <Text style={styles.screenTitle}>Alert Details</Text>

      {!alert ? <Text style={styles.description}>{loadingText}</Text> : (
        <>

      <View style={[styles.severityBadge, { backgroundColor: severityStyles[alert.severity].backgroundColor }]}>
        <Text style={[styles.severityText, { color: severityStyles[alert.severity].color }]}>{alert.severity}</Text>
      </View>
      <Text style={styles.alertTitle}>{alert.title}</Text>

      <BaseCard style={styles.infoCard}>
        <InfoRow label="Issued By" value={alert.issuedBy} icon="business-outline" />
        <InfoRow label="Date & Time" value={alert.timestamp} icon="calendar-outline" />
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Status</Text>
          <AlertStatusBadge status={alert.status} />
        </View>
      </BaseCard>

      <Text style={styles.sectionTitle}>Full Description</Text>
      <Text style={styles.description}>{alert.description}</Text>

      <Text style={styles.sectionTitle}>Affected Areas</Text>
      <BaseCard style={styles.areasCard}>
        {alert.affectedAreas.map((area) => (
          <View key={area} style={styles.areaRow}>
            <Ionicons name="location-outline" size={18} color={colors.primary} />
            <Text style={styles.areaText}>{area}</Text>
          </View>
        ))}
      </BaseCard>

      <View style={styles.recommendationsContainer}>
        <RecommendationCard recommendations={alert.recommendations.length ? alert.recommendations : ['Monitor official LGU and MDRRMO updates.']} />
      </View>

      <PrimaryButton title="Share Alert" onPress={shareAlert} leftIcon={<Ionicons name="share-social-outline" size={19} color={colors.text.inverse} />} fullWidth />
        </>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.xl },
  backButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  backText: { ...typography.styles.button, fontFamily: fontFamily.medium, color: colors.primary, marginLeft: spacing.xs },
  screenTitle: { ...typography.styles.screenTitle, color: colors.text.primary, marginBottom: spacing.md },
  severityBadge: { alignSelf: 'flex-start', paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.full, marginBottom: spacing.sm },
  severityText: { ...typography.styles.caption, fontFamily: fontFamily.semibold },
  alertTitle: { ...typography.styles.heading, fontFamily: fontFamily.bold, fontSize: 27, lineHeight: 35, color: colors.text.primary, marginBottom: spacing.md },
  infoCard: { paddingBottom: 0, marginBottom: spacing.lg },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.border.default, paddingTop: spacing.md, paddingBottom: spacing.md },
  statusLabel: { ...typography.styles.body, fontFamily: fontFamily.semibold, color: colors.text.primary },
  sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.bold, color: colors.text.primary, marginBottom: spacing.sm },
  description: { ...typography.styles.body, fontFamily: fontFamily.regular, color: colors.text.secondary, lineHeight: 24, marginBottom: spacing.lg },
  areasCard: { marginBottom: spacing.lg },
  areaRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  areaText: { ...typography.styles.body, fontFamily: fontFamily.regular, color: colors.text.primary, marginLeft: spacing.sm },
  recommendationsContainer: { marginBottom: spacing.lg },
});
