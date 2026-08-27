import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BaseCard } from '@/components/cards/BaseCard';
import { BarangayOfficialHeader } from '@/components/layout/BarangayOfficialHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useOfficialReports } from '@/contexts/OfficialReportsContext';
import { useEvacuationCheckins } from '@/contexts/EvacuationCheckinsContext';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

const dashboardData = {
  priorityFeed: [
    { id: 'evacuation', category: 'EVACUATION NOTICE', message: 'Mandatory evacuation for all residents near the riverbanks. Proceed to San Roque National High School.', time: '3 days ago', icon: 'megaphone-outline' as const, pinned: true },
    { id: 'flood', category: 'FLOOD ALERT', message: 'Heavy to intense rainfall is expected within the next 3 hours. Possible flooding in low-lying areas.', time: '3 days ago', icon: 'water-outline' as const, pinned: false },
  ],
  recentActivity: [
    { id: 'macarthur', location: 'MacArthur Highway near Jolibee', time: 'Verified 15 mins ago' },
    { id: 'san-vicente', location: 'San Vicente Barangay Hall', time: 'Verified 1 hour ago' },
  ],
};

type Route = '/official/reports' | '/official/submit-report' | '/official/qr-scan' | '/official/alerts';

export default function OfficialDashboard() {
  const router = useRouter();
  const { pendingCount, verifiedTodayCount } = useOfficialReports();
  const { checkinsToday } = useEvacuationCheckins();
  const goTo = (route: Route) => router.push(route);
  const summary = [
    { label: 'Pending Reports', value: pendingCount, icon: 'document-text-outline' as const, route: '/official/reports' as const },
    { label: 'Verified Today', value: verifiedTodayCount, icon: 'checkmark-circle-outline' as const, route: '/official/reports' as const },
    { label: 'Check-ins Today', value: checkinsToday, icon: 'qr-code-outline' as const, route: '/official/qr-scan' as const },
  ];

  return (
    <ScreenContainer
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
          {dashboardData.priorityFeed.map((item) => <Pressable key={item.id} accessibilityRole="button" style={({ pressed }) => [styles.feedCard, item.pinned && styles.pinnedFeedCard, pressed && styles.pressed]} onPress={() => goTo('/official/alerts')}><View style={[styles.feedIcon, item.pinned && styles.pinnedFeedIcon]}><Ionicons name={item.icon} size={20} color={item.pinned ? '#B45309' : colors.primary} /></View><View style={styles.feedCopy}><View style={styles.feedLabelRow}><Text style={[styles.feedCategory, item.pinned && styles.pinnedFeedCategory]}>{item.category}</Text>{item.pinned ? <View style={styles.pinnedBadge}><Ionicons name="pin" size={10} color="#92400E" /><Text style={styles.pinnedText}>Pinned</Text></View> : null}</View><Text style={styles.feedMessage}>{item.message}</Text><Text style={styles.feedTime}>{item.time}</Text></View></Pressable>)}
        </View>

        <SectionTitle title="Quick Actions" />
        <View style={styles.actionsRow}>
          <QuickAction label="Verify Reports" icon="checkmark-done-outline" onPress={() => goTo('/official/reports')} />
          <QuickAction label="Submit Report" icon="create-outline" onPress={() => goTo('/official/submit-report')} />
        </View>

        <SectionTitle title="Recent Activity" />
        <BaseCard style={styles.activityCard}>
          {dashboardData.recentActivity.map((item, index) => <Pressable key={item.id} accessibilityRole="button" style={({ pressed }) => [styles.activityRow, index > 0 && styles.rowDivider, pressed && styles.pressed]} onPress={() => goTo('/official/reports')}><View style={styles.activityIcon}><Ionicons name="checkmark-circle-outline" size={19} color="#15803D" /></View><View style={styles.activityCopy}><Text style={styles.activityType}>REPORT VERIFIED</Text><Text style={styles.activityLocation}>{item.location}</Text><Text style={styles.activityTime}>{item.time}</Text></View><Ionicons name="chevron-forward" size={17} color={colors.text.secondary} /></Pressable>)}
        </BaseCard>
      </View>
    </ScreenContainer>
  );
}

function SectionTitle({ title }: { title: string }) { return <Text style={styles.sectionTitle}>{title}</Text>; }

function QuickAction({ label, icon, onPress }: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }) {
  return <Pressable accessibilityRole="button" style={({ pressed }) => [styles.quickAction, pressed && styles.pressed]} onPress={onPress}><View style={styles.quickActionIcon}><Ionicons name={icon} size={24} color={colors.primary} /></View><Text style={styles.quickActionText}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: 116 },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary, marginTop: 16, marginBottom: 10 },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryCard: { flex: 1, minHeight: 112, borderRadius: radius.lg, padding: 11, backgroundColor: colors.surface.default, shadowColor: '#0F172A', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 5, elevation: 2 },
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
  actionsRow: { flexDirection: 'row', gap: 10 },
  quickAction: { flex: 1, minHeight: 103, borderRadius: radius.lg, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#F8FBFF', alignItems: 'center', justifyContent: 'center', padding: spacing.sm },
  quickActionIcon: { width: 42, height: 42, borderRadius: radius.full, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  quickActionText: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 20, color: colors.primary, textAlign: 'center' },
  activityCard: { paddingVertical: 2 },
  activityRow: { minHeight: 74, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: 10 },
  activityIcon: { width: 36, height: 36, borderRadius: radius.full, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  activityCopy: { flex: 1, paddingRight: 6 },
  activityType: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 10, lineHeight: 14, letterSpacing: 0.4, color: '#15803D' },
  activityLocation: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.text.primary, marginTop: 1 },
  activityTime: { ...typography.styles.caption, fontSize: 12, lineHeight: 16, color: colors.text.secondary, marginTop: 2 },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.border.default },
  qrFab: { flexDirection: 'row', alignItems: 'center', gap: 7, marginRight: 18, marginBottom: 16, paddingHorizontal: 17, height: 52, borderRadius: radius.full, backgroundColor: colors.primary, shadowColor: '#0F172A', shadowOpacity: 0.2, shadowOffset: { width: 0, height: 5 }, shadowRadius: 8, elevation: 6 },
  qrFabText: { ...typography.styles.button, fontSize: 14, lineHeight: 20, color: colors.text.inverse },
  pressed: { opacity: 0.76 },
});
