import { reportLocationLabel } from '@/services/reportPresentation';
import { CompactAlertCard } from '@/components/alerts/CompactAlertCard';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { FeedState } from '@/components/common/FeedState';
import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { BarangayOfficialHeader } from '@/components/layout/BarangayOfficialHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useOfficialReports } from '@/contexts/OfficialReportsContext';
import { useEvacuationCheckins } from '@/contexts/EvacuationCheckinsContext';
import { useOfficialAlerts } from '@/contexts/OfficialAlertsContext';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type Route = '/official/reports' | '/official/submit-report' | '/official/qr-scan' | '/official/alerts' | '/official/evacuation';

export default function OfficialDashboard() {
  const router = useRouter();
  const { reports, pendingCount, verifiedTodayCount } = useOfficialReports();
  const { checkinsToday } = useEvacuationCheckins();
  const { alerts, loading, error, retry } = useOfficialAlerts();
  const goTo = (route: Route) => router.push(route);
  const summary = [
    { label: 'Pending Reports', value: pendingCount, icon: 'document-text-outline' as const, route: '/official/reports' as const },
    { label: 'Verified Today', value: verifiedTodayCount, icon: 'checkmark-circle-outline' as const, route: '/official/reports' as const },
    { label: 'Check-ins Today', value: checkinsToday, icon: 'qr-code-outline' as const, route: '/official/evacuation' as const },
  ];
  const priorityRank = { Critical: 0, High: 1, Normal: 2 };
  const priorityAlerts = alerts.filter(alert => alert.status === 'Active').sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
  const recentActivity = reports
    .filter((report) => report.status !== 'Pending')
    .slice(0, 3);

  return (
    <ScreenContainer bottomSafeArea={false}
      header={<BarangayOfficialHeader />}
      scrollable
      contentContainerStyle={styles.content}
      backgroundColor={colors.background.default}
      floatingActionButton={<Pressable accessibilityRole="button" accessibilityLabel="Scan household QR" style={({ pressed }) => [styles.qrFab, pressed && styles.pressed]} onPress={() => goTo('/official/qr-scan')}><Ionicons name="qr-code-outline" size={23} color={colors.text.inverse} /><Text style={styles.qrFabText}>QR Scan</Text></Pressable>}
    >
      <View style={styles.inner}>
        <SectionTitle title="Today's Summary" />
        <View style={styles.summaryRow}>
          {summary.map((item) => <Pressable key={item.label} accessibilityRole="button" style={({ pressed }) => [styles.summaryCard, pressed && styles.pressed]} onPress={() => goTo(item.route)}><View style={styles.summaryIcon}><Ionicons name={item.icon} size={18} color={colors.primary} /></View><Text style={styles.summaryValue}>{item.value}</Text><Text style={styles.summaryLabel}>{item.label}</Text></Pressable>)}
        </View>

        <SectionTitle title="Priority Feed" />
        <View style={styles.feedList}>
          {loading || error || !priorityAlerts.length ? <FeedState loading={loading} error={error} onRetry={retry} /> : null}
          {!loading && !error && priorityAlerts.slice(0, 2).map((item) => <CompactAlertCard key={item.id} title={item.title} description={item.description} category={item.category} timestamp={item.timeAgo} source={item.issuedBy} badge={item.priority} unread={!item.isRead} tone={item.priority === 'Critical' ? 'critical' : item.priority === 'High' ? 'warning' : 'info'} onPress={() => router.push({ pathname: '/official/alert-details', params: { alertId: item.id } })} />)}
        </View>

        <SectionTitle title="Quick Actions" />
        <View style={styles.actionsRow}>
          <QuickAction label="Verify Reports" icon="shield-checkmark" onPress={() => goTo('/official/reports')} />
          <QuickAction label="Submit Report" icon="document-text" onPress={() => goTo('/official/submit-report')} />
          <QuickAction label="Evac Monitor" icon="business" onPress={() => goTo('/official/evacuation')} />
        </View>

        <SectionTitle title="Recent Activity" />
        <BaseCard style={styles.activityCard}>
          {recentActivity.length ? recentActivity.map((item, index) => {
            const rejected = item.status === 'Rejected';
            const resolved = item.status === 'Resolved';
            const tone = rejected ? colors.danger : colors.success;
            return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.type + ' report, ' + item.status + ', ' + reportLocationLabel(item.location)} style={({ pressed }) => [styles.activityRow, index > 0 && styles.rowDivider, pressed && styles.pressed]} onPress={() => goTo('/official/reports')}>
              <View style={[styles.activityIcon, rejected && styles.activityIconRejected]}>
                <Ionicons name={rejected ? 'close-circle-outline' : resolved ? 'checkmark-done-outline' : 'shield-checkmark-outline'} size={19} color={rejected ? colors.danger : colors.primary} />
              </View>
              <View style={styles.activityCopy}>
                <View style={styles.activityHeading}>
                  <Text style={styles.activityType}>{item.type === 'Flooding' ? 'Flood report' : 'Road report'}</Text>
                  <View style={[styles.activityBadge, rejected && styles.activityBadgeRejected]}><Text style={[styles.activityStatus, { color: tone }]}>{item.status}</Text></View>
                </View>
                <Text style={styles.activityLocation} numberOfLines={2}>{reportLocationLabel(item.location)}</Text>
                <View style={styles.activityMetadata}><Ionicons name="time-outline" size={12} color={colors.text.disabled} /><Text style={styles.activityTime}>{item.verifiedAt ?? item.submittedAt}</Text></View>
              </View>
              <Ionicons name="chevron-forward" size={15} color={colors.text.disabled} />
            </Pressable>;
          }) : <View style={styles.emptyActivity}><Ionicons name="document-text-outline" size={22} color={colors.text.disabled} /><Text style={styles.emptyActivityText}>No reviewed reports yet.</Text></View>}
        </BaseCard>
      </View>
    </ScreenContainer>
  );
}

function SectionTitle({ title }: { title: string }) { return <Text style={styles.sectionTitle}>{title}</Text>; }

function QuickAction({ label, icon, onPress }: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  return <Pressable accessibilityRole="button" style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]} onPress={onPress}><View style={styles.quickActionIcon}><Ionicons name={icon} size={26} color={colors.primary} /></View><Text style={styles.quickActionText}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.lg },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary, marginTop: 16, marginBottom: 10 },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryCard: { flex: 1, minWidth: 0, minHeight: 112, borderRadius: radius.lg, padding: 10, backgroundColor: colors.surface.default, shadowColor: '#0F172A', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 5, elevation: 2 },
  summaryIcon: { width: 31, height: 31, borderRadius: radius.full, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  summaryValue: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 25, lineHeight: 31, color: colors.text.primary, marginTop: 7 },
  summaryLabel: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 11, lineHeight: 15, color: colors.text.secondary, marginTop: 1 },
  feedList: { gap: 10 },
  feedCard: { flexDirection: 'row', borderRadius: radius.lg, padding: spacing.md, backgroundColor: colors.surface.default, borderWidth: 1, borderColor: colors.border.default, shadowColor: '#0F172A', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4, elevation: 1 },
  pinnedFeedCard: { backgroundColor: '#FFFBEB', borderColor: '#FCD34D' },
  feedIcon: { width: 37, height: 37, borderRadius: radius.full, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  pinnedFeedIcon: { backgroundColor: '#FEF3C7' },
  feedCopy: { flex: 1 },
  feedLabelRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  feedCategory: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 11, lineHeight: 15, letterSpacing: 0.35, color: colors.primary },
  pinnedFeedCategory: { color: '#B45309' },
  pinnedBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: radius.full, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: '#FDE68A' },
  pinnedText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 10, lineHeight: 13, color: '#92400E' },
  feedMessage: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.primary, marginTop: 5 },
  feedTime: { ...typography.styles.caption, fontSize: 12, lineHeight: 16, color: colors.text.secondary, marginTop: 7 },
  actionsRow: { flexDirection: 'row', gap: 8 },
  quickAction: { flex: 1, minWidth: 0, minHeight: 103, borderRadius: radius.lg, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#F8FBFF', alignItems: 'center', justifyContent: 'center', padding: spacing.sm },
  quickActionIcon: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  quickActionText: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 17, color: colors.primary, textAlign: 'center' },
  activityCard: { padding: 0, borderWidth: 1, borderColor: colors.border.default, overflow: 'hidden' },
  activityRow: { minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 14 },
  activityIcon: { width: 34, height: 34, flexShrink: 0, borderRadius: radius.md, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  activityIconRejected: { backgroundColor: '#FEF2F2' },
  activityCopy: { flex: 1, minWidth: 0 },
  activityHeading: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 4 },
  activityType: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.text.primary, flexShrink: 1 },
  activityBadge: { borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: '#EAF9EF' },
  activityBadgeRejected: { backgroundColor: '#FEF2F2' },
  activityStatus: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 10, lineHeight: 14 },
  activityLocation: { ...typography.styles.body, fontSize: 12, lineHeight: 18, color: colors.text.secondary },
  activityMetadata: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 },
  activityTime: { ...typography.styles.caption, fontSize: 11, lineHeight: 16, color: colors.text.disabled, flexShrink: 1 },
  emptyActivity: { minHeight: 90, gap: 8, alignItems: 'center', justifyContent: 'center', padding: spacing.md },
  emptyActivityText: { ...typography.styles.body, fontSize: 13, lineHeight: 18, color: colors.text.secondary, textAlign: 'center' },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border.default },
  qrFab: { flexDirection: 'row', alignItems: 'center', gap: 7, marginRight: 18, marginBottom: 16, paddingHorizontal: 17, height: 52, borderRadius: radius.full, backgroundColor: colors.primary, shadowColor: '#0F172A', shadowOpacity: 0.2, shadowOffset: { width: 0, height: 5 }, shadowRadius: 8, elevation: 6 },
  qrFabText: { ...typography.styles.button, fontSize: 14, lineHeight: 20, color: colors.text.inverse },
  pressed: { opacity: 0.76 },
});
