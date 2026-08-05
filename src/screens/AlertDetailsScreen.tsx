import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AlertStatusBadge, type AlertStatus } from '@/components/alerts/AlertStatusBadge';
import { InfoRow } from '@/components/alerts/InfoRow';
import { RecommendationCard } from '@/components/alerts/RecommendationCard';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { BaseCard } from '@/components/cards/BaseCard';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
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

const mockAlertDetails: Record<string, AlertDetails> = {
  'heavy-rainfall-warning': {
    id: 'heavy-rainfall-warning', severity: 'Critical', title: 'Heavy Rainfall Warning', issuedBy: 'PAGASA', timestamp: 'Today • 3:45 PM',
    description: 'Heavy to intense rainfall is expected within the next three hours. Flooding may occur in low-lying and flood-prone areas.',
    affectedAreas: ['Barangay San Roque', 'Barangay Longos', 'Barangay Borol 1st'],
    recommendations: ['Prepare emergency supplies.', 'Stay indoors.', 'Follow LGU advisories.'], status: 'Active',
  },
  'thunderstorm-advisory': {
    id: 'thunderstorm-advisory', severity: 'Weather', title: 'Thunderstorm Advisory', issuedBy: 'PAGASA', timestamp: 'Today • 2:30 PM',
    description: 'Moderate to heavy rainfall with lightning and strong winds may affect the municipality this afternoon.',
    affectedAreas: ['Barangay Longos', 'Barangay Wawa', 'Barangay San Roque'],
    recommendations: ['Stay indoors during thunderstorms.', 'Avoid open fields and tall trees.', 'Monitor official announcements.'], status: 'Monitoring',
  },
  'flood-advisory': {
    id: 'flood-advisory', severity: 'Weather', title: 'Flood Advisory', issuedBy: 'MDRRMO', timestamp: 'Today • 1:15 PM',
    description: 'Water levels in nearby rivers are rising. Residents in low-lying and flood-prone communities should remain alert.',
    affectedAreas: ['Barangay San Roque', 'Barangay Borol 1st', 'Barangay Wawa'],
    recommendations: ['Avoid flooded roads.', 'Prepare emergency supplies.', 'Follow LGU advisories.'], status: 'Active',
  },
  'evacuation-notice': {
    id: 'evacuation-notice', severity: 'Critical', title: 'Evacuation Notice - Barangay San Roque', issuedBy: 'MDRRMO', timestamp: 'Today • 12:45 PM',
    description: 'Residents near the riverbanks are advised to proceed to San Roque National High School for immediate evacuation.',
    affectedAreas: ['Barangay San Roque'],
    recommendations: ['Bring essential documents and medicines.', 'Proceed to the designated evacuation center.', 'Assist children and senior citizens.'], status: 'Active',
  },
  'community-announcement': {
    id: 'community-announcement', severity: 'Community', title: 'Community Announcement', issuedBy: 'LGU Balagtas', timestamp: 'Yesterday • 5:20 PM',
    description: 'Emergency supply packs will be distributed at the barangay hall beginning at 9:00 AM tomorrow.',
    affectedAreas: ['Barangay Longos', 'Barangay Borol 1st'],
    recommendations: ['Bring a valid identification card.', 'Follow the announced distribution schedule.', 'Monitor LGU announcements for updates.'], status: 'Monitoring',
  },
  'road-closure-advisory': {
    id: 'road-closure-advisory', severity: 'Critical', title: 'Road Closure Advisory', issuedBy: 'LGU Balagtas', timestamp: 'Yesterday • 4:10 PM',
    description: 'The Mabini Bridge access road is temporarily closed due to rising floodwater and unsafe travel conditions.',
    affectedAreas: ['Barangay Wawa', 'Barangay San Roque'],
    recommendations: ['Use approved alternate routes.', 'Avoid driving through floodwater.', 'Monitor official traffic advisories.'], status: 'Resolved',
  },
};

const fallbackAlert = mockAlertDetails['heavy-rainfall-warning'];

const severityStyles = {
  Critical: { backgroundColor: '#FDEEEE', color: colors.danger },
  Weather: { backgroundColor: '#FFF4E5', color: '#D97706' },
  Community: { backgroundColor: '#EAF3FF', color: colors.primary },
} as const;

export function AlertDetailsScreen() {
  const { alertId } = useLocalSearchParams<{ alertId?: string }>();
  const alert = typeof alertId === 'string' ? mockAlertDetails[alertId] ?? fallbackAlert : fallbackAlert;
  const severityStyle = severityStyles[alert.severity];

  return (
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.default}>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.backButton}>
        <Ionicons name="arrow-back" size={21} color={colors.primary} />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      <Text style={styles.screenTitle}>Alert Details</Text>

      <View style={[styles.severityBadge, { backgroundColor: severityStyle.backgroundColor }]}>
        <Text style={[styles.severityText, { color: severityStyle.color }]}>{alert.severity}</Text>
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
        <RecommendationCard recommendations={alert.recommendations} />
      </View>

      <PrimaryButton title="Share Alert" leftIcon={<Ionicons name="share-social-outline" size={19} color={colors.text.inverse} />} fullWidth />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.xl },
  backButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  backText: { ...typography.styles.button, fontFamily: fontFamily.medium, color: colors.primary, marginLeft: spacing.xs },
  screenTitle: { ...typography.styles.title, fontFamily: fontFamily.bold, color: colors.text.primary, marginBottom: spacing.md },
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
