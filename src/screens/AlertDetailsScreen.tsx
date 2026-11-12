import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform, Pressable, Share, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AlertStatusBadge } from '@/components/alerts/AlertStatusBadge';
import { InfoRow } from '@/components/alerts/InfoRow';
import { RecommendationCard } from '@/components/alerts/RecommendationCard';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { BaseCard } from '@/components/cards/BaseCard';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/contexts/NotificationsContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { openAlertShareSheet } from '@/services/alertSharing';
import { watchAlertDetails, type SavedAlertDetails } from '@/services/alerts';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

const severityStyles = {
  Critical: { backgroundColor: '#FDEEEE', color: colors.danger },
  Weather: { backgroundColor: '#FFF4E5', color: '#D97706' },
  Community: { backgroundColor: '#EAF3FF', color: colors.primary },
} as const;

export function AlertDetailsScreen() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { markAsRead } = useNotifications();
  const barangayId = user?.barangayId;
  const uid = user?.id;
  const { alertId } = useLocalSearchParams<{ alertId?: string }>();
  const [result, setResult] = useState<{ key: string; alert: SavedAlertDetails | null; message: string } | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const shareBusy = useRef(false);
  const key = JSON.stringify([uid, barangayId, alertId]);

  useEffect(() => {
    if (!uid || typeof alertId !== 'string' || !alertId || alertId.includes('/')) return;
    return watchAlertDetails(alertId, barangayId, alert => {
      setResult({ key, alert, message: 'This alert is no longer available.' });
    }, error => {
      const unavailable = (error as { code?: string })?.code === 'permission-denied';
      setResult({ key, alert: null, message: unavailable ? 'This alert is no longer available.' : 'Unable to load alert.' });
    });
  }, [alertId, barangayId, key, uid]);

  const current = result?.key === key ? result : null;
  const currentAlert = current?.alert ?? null;
  const openedAlertId = currentAlert?.id;
  useEffect(() => { if (openedAlertId) markAsRead(`alert:${openedAlertId}`); }, [openedAlertId, markAsRead]);
  const shareAlert = async () => {
    if (!currentAlert || shareBusy.current) return;
    shareBusy.current = true;
    setSharing(true);
    setShareError(null);
    try {
      await openAlertShareSheet(currentAlert, t, (content, options) => Share.share(content, options), Platform.OS === 'android');
    } catch {
      setShareError(key);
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

      {!currentAlert ? <Text style={styles.description}>{typeof alertId !== 'string' || !alertId || alertId.includes('/') ? 'No alert selected.' : current?.message ?? 'Loading alert...'}</Text> : (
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

      {currentAlert.navigationQuery ? <PrimaryButton title="Navigate Now" style={{ marginBottom: spacing.md }} onPress={() => {
        void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(currentAlert.navigationQuery!)}`).catch(() => Alert.alert(t('Unable to open navigation'), t('Please try again.')));
      }} fullWidth /> : null}
      <View style={styles.recommendationsContainer}>
        <RecommendationCard recommendations={currentAlert.recommendations.length ? currentAlert.recommendations : ['Monitor official LGU and MDRRMO updates.']} />
      </View>

      <PrimaryButton title={sharing ? 'Opening share menu...' : 'Share Alert'} onPress={() => void shareAlert()} isLoading={sharing} leftIcon={<Ionicons name="share-social-outline" size={19} color={colors.text.inverse} />} fullWidth />
        {shareError === key ? (
        <Text accessibilityLiveRegion="polite" style={styles.shareError}>Could not open the share menu. Please try again.</Text>
      ) : null}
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
  shareError: { ...typography.styles.body, color: colors.danger, marginTop: spacing.sm },
  recommendationsContainer: { marginBottom: spacing.lg },
});
