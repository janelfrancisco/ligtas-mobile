import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AlertStatusBadge, type AlertStatus } from '@/components/alerts/AlertStatusBadge';
import { InfoRow } from '@/components/alerts/InfoRow';
import { RecommendationCard } from '@/components/alerts/RecommendationCard';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { BaseCard } from '@/components/cards/BaseCard';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useLanguage } from '@/contexts/LanguageContext';
import { alertShareMessage } from '@/services/alertSharing';
import { getAlertDetails } from '@/services/alerts';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type AlertDetails = {
  id: string;
  displayId: string;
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
  const { t } = useLanguage();
  const [sharing, setSharing] = useState(false);
  const shareBusy = useRef(false);
  const { alertId } = useLocalSearchParams<{ alertId?: string }>();
  const [alert, setAlert] = useState<AlertDetails | null>(null);
  const [loadedAlertId, setLoadedAlertId] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState('Loading alert...');

  useEffect(() => {
    let mounted = true;
    if (typeof alertId !== 'string') {
      return;
    }

    getAlertDetails(alertId)
      .then((nextAlert) => {
        if (!mounted) return;
        setAlert(nextAlert);
        setLoadedAlertId(alertId);
        if (!nextAlert) setLoadingText('Alert not found.');
      })
      .catch(() => {
        if (mounted) { setLoadingText('Unable to load alert.'); setLoadedAlertId(alertId); }
      });

    return () => { mounted = false; };
  }, [alertId]);
  const currentAlert = loadedAlertId === alertId ? alert : null;

  const shareAlert = async () => {
    if (!currentAlert || shareBusy.current) return;
    shareBusy.current = true;
    setSharing(true);
    try {
      await Share.share({ title: currentAlert.title, message: alertShareMessage(currentAlert, t) });
    } catch {
      Alert.alert(t('Sharing unavailable'), t('Could not open the share menu. Please try again.'));
    } finally {
      shareBusy.current = false;
      setSharing(false);
    }
  };

  return (
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.default}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
        <Ionicons name="arrow-back" size={21} color={colors.primary} />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      <Text style={styles.screenTitle}>Alert Details</Text>

      {!currentAlert ? <Text style={styles.description}>{typeof alertId !== 'string' ? 'No alert selected.' : loadedAlertId === alertId ? loadingText : 'Loading alert...'}</Text> : (
        <>

      <View style={[styles.severityBadge, { backgroundColor: severityStyles[currentAlert.severity].backgroundColor }]}>
        <Text style={[styles.severityText, { color: severityStyles[currentAlert.severity].color }]}>{currentAlert.severity}</Text>
      </View>
      <Text style={styles.alertTitle}>{currentAlert.title}</Text>

      <BaseCard style={styles.infoCard}>
        <InfoRow label="Alert ID" value={currentAlert.displayId} icon="document-text-outline" />
        <InfoRow label="Issued By" value={currentAlert.issuedBy} icon="business-outline" />
        <InfoRow label="Date & Time" value={currentAlert.timestamp} icon="calendar-outline" />
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Status</Text>
          <AlertStatusBadge status={currentAlert.status} />
        </View>
      </BaseCard>

      <Text style={styles.sectionTitle}>Full Description</Text>
      <Text style={styles.description}>{currentAlert.description}</Text>

      <Text style={styles.sectionTitle}>Affected Areas</Text>
      <BaseCard style={styles.areasCard}>
        {currentAlert.affectedAreas.map((area) => (
          <View key={area} style={styles.areaRow}>
            <Ionicons name="location-outline" size={18} color={colors.primary} />
            <Text style={styles.areaText}>{area}</Text>
          </View>
        ))}
      </BaseCard>

      <View style={styles.recommendationsContainer}>
        <RecommendationCard recommendations={currentAlert.recommendations.length ? currentAlert.recommendations : ['Monitor official LGU and MDRRMO updates.']} />
      </View>

      <PrimaryButton title={sharing ? 'Opening share menu...' : 'Share Alert'} onPress={() => void shareAlert()} disabled={sharing} leftIcon={<Ionicons name="share-social-outline" size={19} color={colors.text.inverse} />} fullWidth />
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
