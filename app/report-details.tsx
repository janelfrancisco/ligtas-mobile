import { RoadConditions } from '@/components/reports/RoadConditions';
import { OfficialReportBadge } from '@/components/reports/OfficialReportBadge';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { VerificationBadge, type VerificationStatus } from '@/components/reports/VerificationBadge';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/services/firebase';
import { timestampText } from '@/services/firestoreMappers';
import { reportLocationLabel, reportReviewStatus, reportResolutionDate } from '@/services/reportPresentation';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export default function ReportDetails() {
  const insets = useSafeAreaInsets();
  const { reportId } = useLocalSearchParams<{ reportId: string }>();
  const { user } = useAuth();
  const [report, setReport] = useState<Record<string, any> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  const [viewerPhoto, setViewerPhoto] = useState<string | null>(null);
  const [viewerError, setViewerError] = useState(false);
  /* eslint-disable react-hooks/set-state-in-effect -- reset these local fields when the route key changes. */
  useEffect(() => {
    setReport(null); setError(''); setLoading(true); setImageError(false);
    if (!user?.id || !reportId || reportId.includes('/')) { setError('Report unavailable. Please sign in.'); setLoading(false); return; }
    const timeout = setTimeout(() => { setLoading(false); setError('Unable to load the report. Check your connection.'); }, 15000);
    const stop = onSnapshot(doc(db, 'reports', reportId), (snapshot) => {
      clearTimeout(timeout); setLoading(false);
      const data = snapshot.data();
      const publicStatus = data ? reportReviewStatus(data) : 'Pending';
      const canDisplay = data && (user.role !== 'RESIDENT' || data.reporterId === user.id || ['Verified','Resolved'].includes(publicStatus));
      setReport(canDisplay ? data : null);
      setError(canDisplay ? '' : 'This report is no longer available.');
    }, () => { clearTimeout(timeout); setLoading(false); setReport(null); setError('This report is unavailable or you do not have access.'); });
    return () => { clearTimeout(timeout); stop(); };
  }, [reportId, user?.id]);
  /* eslint-enable react-hooks/set-state-in-effect */
  const photo = typeof report?.photoUrl === 'string' && report.photoUrl.startsWith('https://') ? report.photoUrl : null;
  const isRoad = String(report?.type ?? report?.reportType ?? '').toLowerCase().includes('road');
  const status: VerificationStatus = reportReviewStatus(report ?? {});
  const condition = report?.waterLevel ?? report?.roadStatus ?? report?.condition;
  const rawLocation = String(report?.location ?? '');
  const coordinates = rawLocation.match(/[\(\[]?\s*[+-]?\d{1,2}\.\d+\s*,\s*[+-]?\d{1,3}\.\d+\s*[\)\]]?/g) ?? [];
  const pinLabel = rawLocation.match(/^(?:pinned|pin)\s+location/i)?.[0];
  const locationMetadata = [pinLabel, ...coordinates.map(value => value.trim())].filter(Boolean).join(' \u00b7 ');
  const closeDetails = () => router.canGoBack() ? router.back() : router.replace('/(tabs)/reports');
  return <View style={[styles.overlay, { paddingTop: insets.top }]}>
    <Pressable accessibilityRole="button" accessibilityLabel="Close report details" style={StyleSheet.absoluteFill} onPress={closeDetails} />
    <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
    <View style={styles.header}>
      <Text style={styles.headerTitle}>Report Details</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Close report details" onPress={closeDetails} style={styles.back}>
        <Ionicons name="close" size={24} color={colors.text.primary} />
      </Pressable>
    </View>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
    {loading ? <View style={styles.stateCard}><ActivityIndicator color={colors.primary} /><Text style={styles.body}>Loading report...</Text></View> : null}
    {error ? <View style={styles.stateCard}><Ionicons name="alert-circle-outline" size={28} color={colors.text.disabled} /><Text accessibilityRole="alert" style={styles.body}>{error}</Text></View> : null}
    {report ? <View style={styles.card}>
      {photo && !imageError ? <Pressable accessibilityRole="button" accessibilityLabel="View report photo full screen" onPress={() => { setViewerError(false); setViewerPhoto(photo); }}><Image source={{ uri: photo }} style={styles.photo} resizeMode="contain" onError={() => setImageError(true)} accessibilityLabel="Original submitted report photo" /><View pointerEvents="none" style={styles.expandIcon}><Ionicons name="expand-outline" size={20} color={colors.text.inverse} /></View></Pressable> : <View style={styles.photoPlaceholder}><Ionicons name="image-outline" size={36} color={colors.text.disabled} /><Text style={styles.meta}>{imageError ? 'Photo could not be loaded. Check your connection.' : 'No photo available'}</Text></View>}
      <View style={styles.details}>
        <View style={styles.badges}>
          <View style={[styles.typeBadge, isRoad && styles.roadBadge]}><Ionicons name={isRoad ? 'car-outline' : 'water-outline'} size={14} color={isRoad ? '#EA580C' : colors.primary} /><Text style={[styles.typeText, isRoad && styles.roadText]}>{isRoad ? 'Road Update' : 'Flooding'}</Text></View>
          <OfficialReportBadge official={report.submittedByOfficial === true} /><VerificationBadge status={status} />
        </View>
        <Text style={styles.title} translate={false}>{reportLocationLabel(report.location)}</Text>
        {locationMetadata ? <Text style={styles.locationMetadata} translate={false} selectable>{locationMetadata}</Text> : null}
        {report.barangay ? <Text style={styles.meta}>{report.barangay}</Text> : null}
        <View style={styles.detailRow}><Text style={styles.detailLabel}>Description</Text><Text style={styles.detailValue}>{report.description || 'No description provided.'}</Text></View>
        {isRoad ? <RoadConditions roadStatus={report.roadStatus} floodingLevel={report.floodingLevel} condition={report.condition} /> : condition ? <View style={styles.detailRow}><Text style={styles.detailLabel}>{isRoad ? 'Road Status' : 'Water Level'}</Text><Text style={styles.detailValue}>{condition}</Text></View> : null}
        {!photo && report.photoLocalUri ? <Text style={styles.meta}>This older report has no shared photo. The original uploader needs to submit the photo again.</Text> : null}
        <View style={styles.detailRow}><Text style={styles.detailLabel}>Reporter</Text><Text style={styles.detailValue}>{report.reporterName ?? report.reporter ?? 'Resident'}</Text></View>
        {status === 'Resolved' && <View style={styles.detailRow}><Text style={styles.detailLabel}>Resolved</Text><Text style={styles.detailValue}>{reportResolutionDate(report.resolvedAt) || 'Resolution date not recorded.'}</Text></View>}
        <View style={styles.detailRow}><Text style={styles.detailLabel}>Submitted</Text><Text style={styles.detailValue}>{timestampText(report.createdAt, 'Recently')}</Text></View>
        <View style={styles.detailRow}><Text style={styles.detailLabel}>Status</Text><Text style={styles.detailValue}>{status}</Text></View>
      </View>
    </View> : null}
    </ScrollView>
    </View>
    <Modal visible={viewerPhoto !== null} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setViewerPhoto(null)}>
      <View accessibilityViewIsModal style={[styles.viewer, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.sm }]}>
        <View style={styles.viewerHeader}><Text style={styles.viewerTitle}>Report photo</Text><Pressable accessibilityRole="button" accessibilityLabel="Close photo" style={styles.back} onPress={() => setViewerPhoto(null)}><Ionicons name="close" size={28} color={colors.text.inverse} /></Pressable></View>
        {viewerError ? <Text accessibilityRole="alert" style={styles.viewerMessage}>Photo could not be loaded. Check your connection.</Text> : viewerPhoto ? <Image source={{ uri: viewerPhoto }} style={styles.viewerImage} resizeMode="contain" onError={() => setViewerError(true)} accessibilityLabel="Full-size submitted report photo" /> : null}
      </View>
    </Modal>
  </View>;
}
const styles = StyleSheet.create({
  expandIcon: { position: 'absolute', right: 12, bottom: 12, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: radius.full, padding: 8 },
  viewer: { flex: 1, backgroundColor: '#000000' },
  viewerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md },
  viewerTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, color: colors.text.inverse },
  viewerImage: { flex: 1, width: '100%' },
  viewerMessage: { ...typography.styles.body, color: colors.text.inverse, padding: spacing.lg, textAlign: 'center' },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.5)' },
  sheet: { maxHeight: '88%', borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.background.default, paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  content: { paddingBottom: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 21, lineHeight: 28, color: colors.text.primary, flex: 1 },
  card: { backgroundColor: colors.background.elevated },
  details: { paddingTop: spacing.md },
  detailRow: { paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.border.default },
  detailLabel: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 16, color: colors.text.secondary },
  detailValue: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.primary, marginTop: 3 },
  badges: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm },
  typeBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#EAF3FF', borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  typeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.primary },
  roadBadge: { backgroundColor: '#FFF1DF' },
  roadText: { color: '#EA580C' },
  location: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  title: { ...typography.styles.title, fontFamily: fontFamily.semibold, fontSize: 21, lineHeight: 28, color: colors.text.primary, marginTop: 10, marginBottom: 4 },
  date: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  locationMetadata: { ...typography.styles.caption, fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18, color: colors.text.secondary, marginBottom: 6 },
  meta: { ...typography.styles.caption, color: colors.text.disabled, flexShrink: 1 },
  body: { ...typography.styles.body, fontSize: 14, lineHeight: 22, color: colors.text.secondary },
  condition: { backgroundColor: colors.surface.card, borderRadius: radius.sm, padding: spacing.md, gap: 5 },
  label: { ...typography.styles.caption, color: colors.text.secondary },
  conditionText: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, color: colors.text.primary },
  section: { gap: spacing.sm },
  sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, color: colors.text.primary },
  reporter: { borderTopWidth: 1, borderTopColor: colors.border.default, paddingTop: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: { width: 40, height: 40, borderRadius: radius.full, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  reporterInfo: { flex: 1, gap: 3 },
  reporterName: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 14, color: colors.text.primary },
  photo: { width: '100%', height: 145, backgroundColor: colors.neutral[100], borderRadius: radius.lg },
  photoPlaceholder: { minHeight: 145, padding: spacing.lg, backgroundColor: colors.surface.elevated, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.lg },
  stateCard: { backgroundColor: colors.background.elevated, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md, alignItems: 'center' },
});
