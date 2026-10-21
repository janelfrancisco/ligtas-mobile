import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { VerificationBadge, type VerificationStatus } from '@/components/reports/VerificationBadge';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/services/firebase';
import { timestampText } from '@/services/firestoreMappers';
import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';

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
  useEffect(() => {
    setReport(null); setError(''); setLoading(true); setImageError(false);
    if (!user?.id || !reportId || reportId.includes('/')) { setError('Report unavailable. Please sign in.'); setLoading(false); return; }
    const timeout = setTimeout(() => { setLoading(false); setError('Unable to load the report. Check your connection.'); }, 15000);
    const stop = onSnapshot(doc(db, 'reports', reportId), (snapshot) => {
      clearTimeout(timeout); setLoading(false);
      setReport(snapshot.data() ?? null);
      setError(snapshot.exists() ? '' : 'This report is no longer available.');
    }, () => { clearTimeout(timeout); setLoading(false); setError('This report is unavailable or you do not have access.'); });
    return () => { clearTimeout(timeout); stop(); };
  }, [reportId, user?.id]);
  const photo = typeof report?.photoUrl === 'string' && report.photoUrl.startsWith('https://') ? report.photoUrl : null;
  const isRoad = String(report?.type ?? report?.reportType ?? '').toLowerCase().includes('road');
  const rawStatus = report?.verification ?? report?.status;
  const status: VerificationStatus = ['Verified', 'Pending', 'Rejected', 'Resolved'].includes(rawStatus) ? rawStatus : 'Pending';
  const condition = report?.waterLevel ?? report?.roadStatus ?? report?.condition;
  return <ScreenContainer scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.muted} header={
    <View style={[styles.header, { paddingTop: spacing.sm + (Platform.OS === 'android' ? insets.top : 0) }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/reports')} style={styles.back}>
        <Ionicons name="arrow-back" size={24} color={colors.text.inverse} />
      </Pressable>
      <Text style={styles.headerTitle}>Report Details</Text>
    </View>
  }>
    {loading ? <View style={styles.stateCard}><ActivityIndicator color={colors.primary} /><Text style={styles.body}>Loading report...</Text></View> : null}
    {error ? <View style={styles.stateCard}><Ionicons name="alert-circle-outline" size={28} color={colors.text.disabled} /><Text accessibilityRole="alert" style={styles.body}>{error}</Text></View> : null}
    {report ? <View style={styles.card}>
      {photo && !imageError ? <Pressable accessibilityRole="button" accessibilityLabel="View report photo full screen" onPress={() => { setViewerError(false); setViewerPhoto(photo); }}><Image source={{ uri: photo }} style={styles.photo} resizeMode="contain" onError={() => setImageError(true)} accessibilityLabel="Original submitted report photo" /><View pointerEvents="none" style={styles.expandIcon}><Ionicons name="expand-outline" size={20} color={colors.text.inverse} /></View></Pressable> : <View style={styles.photoPlaceholder}><Ionicons name="image-outline" size={36} color={colors.text.disabled} /><Text style={styles.meta}>{imageError ? 'Photo could not be loaded. Check your connection.' : 'No photo available'}</Text></View>}
      <View style={styles.details}>
        <View style={styles.badges}>
          <View style={[styles.typeBadge, isRoad && styles.roadBadge]}><Ionicons name={isRoad ? 'car-outline' : 'water-outline'} size={14} color={isRoad ? '#EA580C' : colors.primary} /><Text style={[styles.typeText, isRoad && styles.roadText]}>{isRoad ? 'Road Update' : 'Flooding'}</Text></View>
          <VerificationBadge status={status} />
        </View>
        <View style={styles.location}><Ionicons name="location-outline" size={21} color={colors.primary} /><Text style={styles.title}>{report.location}</Text></View>
        <View style={styles.date}><Ionicons name="time-outline" size={15} color={colors.text.disabled} /><Text style={styles.meta}>{timestampText(report.createdAt, 'Recently')}</Text></View>
        {condition ? <View style={styles.condition}><Text style={styles.label}>{isRoad ? 'Road condition' : 'Water level'}</Text><Text style={styles.conditionText}>{condition}</Text></View> : null}
        <View style={styles.section}><Text style={styles.sectionTitle}>Description</Text><Text style={styles.body}>{report.description || 'No description provided.'}</Text></View>
        {!photo && report.photoLocalUri ? <Text style={styles.meta}>This older report has no shared photo. The original uploader needs to submit the photo again.</Text> : null}
        <View style={styles.reporter}><View style={styles.avatar}><Ionicons name="person-outline" size={20} color={colors.primary} /></View><View style={styles.reporterInfo}><Text style={styles.meta}>Reported by</Text><Text style={styles.reporterName}>{report.reporterName ?? 'Resident'}</Text></View></View>
      </View>
    </View> : null}
    <Modal visible={viewerPhoto !== null} animationType="fade" presentationStyle="fullScreen" onRequestClose={() => setViewerPhoto(null)}>
      <View accessibilityViewIsModal style={[styles.viewer, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.sm }]}>
        <View style={styles.viewerHeader}><Text style={styles.viewerTitle}>Report photo</Text><Pressable accessibilityRole="button" accessibilityLabel="Close photo" style={styles.back} onPress={() => setViewerPhoto(null)}><Ionicons name="close" size={28} color={colors.text.inverse} /></Pressable></View>
        {viewerError ? <Text accessibilityRole="alert" style={styles.viewerMessage}>Photo could not be loaded. Check your connection.</Text> : viewerPhoto ? <Image source={{ uri: viewerPhoto }} style={styles.viewerImage} resizeMode="contain" onError={() => setViewerError(true)} accessibilityLabel="Full-size submitted report photo" /> : null}
      </View>
    </Modal>
  </ScreenContainer>;
}
const styles = StyleSheet.create({
  expandIcon: { position: 'absolute', right: 12, bottom: 12, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: radius.full, padding: 8 },
  viewer: { flex: 1, backgroundColor: '#000000' },
  viewerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md },
  viewerTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, color: colors.text.inverse },
  viewerImage: { flex: 1, width: '100%' },
  viewerMessage: { ...typography.styles.body, color: colors.text.inverse, padding: spacing.lg, textAlign: 'center' },
  content: { padding: spacing.md, paddingBottom: 60 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.primary, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...typography.styles.screenTitle, fontFamily: fontFamily.semibold, color: colors.text.inverse, flex: 1 },
  card: { backgroundColor: colors.background.elevated, borderRadius: radius.md, ...shadows.sm },
  details: { padding: spacing.md, gap: spacing.md },
  badges: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm },
  typeBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#EAF3FF', borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  typeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.primary },
  roadBadge: { backgroundColor: '#FFF1DF' },
  roadText: { color: '#EA580C' },
  location: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  title: { ...typography.styles.title, fontFamily: fontFamily.semibold, fontSize: 21, lineHeight: 28, color: colors.text.primary, flex: 1 },
  date: { flexDirection: 'row', alignItems: 'center', gap: 6 },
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
  photo: { width: '100%', height: 280, backgroundColor: colors.neutral[100], borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  photoPlaceholder: { minHeight: 180, padding: spacing.lg, backgroundColor: colors.surface.elevated, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  stateCard: { backgroundColor: colors.background.elevated, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md, alignItems: 'center' },
});
