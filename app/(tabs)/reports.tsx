import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FeedCard, type FeedReport } from '@/components/reports/FeedCard';
import { FloodReportForm } from '@/components/reports/FloodReportForm';
import { MyReportCard, type MyReport } from '@/components/reports/MyReportCard';
import { ReportTypeCard, type ReportType } from '@/components/reports/ReportTypeCard';
import { ReportsTabSwitcher, type ReportsTab } from '@/components/reports/ReportsTabSwitcher';
import { RoadReportForm } from '@/components/reports/RoadReportForm';
import { SuccessModal } from '@/components/reports/SuccessModal';
import { AppHeader } from '@/components/layout/AppHeader';
import { colors, fontFamily, spacing, typography } from '@/theme';

const feed: FeedReport[] = [
  { id: '1', location: 'McArthur Highway near Jollibee', description: 'Knee-deep flooding near the intersection. Vehicles are moving slowly.', reporter: 'Maria Santos', timestamp: '12 minutes ago', verification: 'Verified', photoColor: '#779EAF' },
  { id: '2', location: 'San Vicente Barangay Hall', description: 'Water is rising at the entrance. Please use the alternate route.', reporter: 'R. Dela Cruz', timestamp: '34 minutes ago', verification: 'Pending', photoColor: '#8FAF8C' },
  { id: '3', location: 'Panginay River Bank', description: 'River level is close to the warning mark. Residents are monitoring updates.', reporter: 'A. Reyes', timestamp: '1 hour ago', verification: 'Verified', photoColor: '#728DA8' },
];
const myReports: MyReport[] = [
  { id: '1', type: 'Flooding', verification: 'Verified', location: 'McArthur Highway near Jollibee', date: 'Today, 9:42 AM', description: 'Knee-deep flooding near the intersection.', photoColor: '#779EAF' },
  { id: '2', type: 'Road Update', verification: 'Pending', location: 'Rizal Street, Barangay Centro', date: 'Yesterday, 4:15 PM', description: 'One lane is open due to fallen branches.', photoColor: '#8B9A6D' },
  { id: '3', type: 'Flooding', verification: 'Rejected', location: 'Panginay River Bank', date: 'Aug 3, 10:20 AM', description: 'Water level report submitted for review.', photoColor: '#728DA8' },
];

export default function ReportsTabScreen() {
  const { tab: requestedTab } = useLocalSearchParams<{ tab?: ReportsTab }>();
  const [tab, setTab] = useState<ReportsTab>(requestedTab === 'feed' || requestedTab === 'my-reports' ? requestedTab : 'submit');
  const [type, setType] = useState<ReportType | null>(null);
  const [successVisible, setSuccessVisible] = useState(false);
  useEffect(() => {
    if (requestedTab === 'submit' || requestedTab === 'feed' || requestedTab === 'my-reports') {
      setTab(requestedTab);
      if (requestedTab !== 'submit') setType(null);
    }
  }, [requestedTab]);
  const done = () => { setSuccessVisible(false); setType(null); };
  return <View style={styles.screen}><AppHeader /><ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}><Text style={styles.title}>Reports</Text><ReportsTabSwitcher value={tab} onChange={(next) => { setTab(next); if (next !== 'submit') setType(null); }} />{tab === 'submit' ? <SubmitContent type={type} onType={setType} onSubmit={() => setSuccessVisible(true)} /> : tab === 'feed' ? <View style={styles.list}>{feed.map((report) => <FeedCard key={report.id} {...report} />)}</View> : <View style={styles.list}>{myReports.map((report) => <MyReportCard key={report.id} {...report} />)}</View>}</ScrollView><SuccessModal visible={successVisible} onDone={done} /></View>;
}
function SubmitContent({ type, onType, onSubmit }: { type: ReportType | null; onType: (type: ReportType | null) => void; onSubmit: () => void }) { if (type === 'flood') return <FloodReportForm onBack={() => onType(null)} onSubmit={onSubmit} />; if (type === 'road') return <RoadReportForm onBack={() => onType(null)} onSubmit={onSubmit} />; return <View style={styles.select}><Text style={styles.prompt}>What are you reporting?</Text><ReportTypeCard type="flood" onPress={() => onType('flood')} /><ReportTypeCard type="road" onPress={() => onType('road')} /></View>; }
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.background.default }, content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xl }, title: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 24, color: colors.text.primary, marginBottom: spacing.sm }, prompt: { ...typography.styles.caption, color: colors.text.secondary, marginTop: spacing.md, marginBottom: spacing.sm }, select: { gap: spacing.sm }, list: { gap: spacing.md, marginTop: spacing.md } });
