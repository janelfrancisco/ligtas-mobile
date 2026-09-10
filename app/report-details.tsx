import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/services/firebase';
import { timestampText } from '@/services/firestoreMappers';
import { colors, fontFamily, spacing, typography } from '@/theme';

export default function ReportDetails() {
  const { reportId } = useLocalSearchParams<{ reportId: string }>();
  const { user } = useAuth();
  const [report, setReport] = useState<Record<string, any> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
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
  return <ScreenContainer scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.default}>
    <Pressable accessibilityLabel="Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/reports')} style={styles.back}>
      <Ionicons name="arrow-back" size={24} color={colors.text.primary} /><Text style={styles.title}>Report Details</Text>
    </Pressable>
    {loading ? <ActivityIndicator color={colors.primary} /> : null}
    {error ? <Text style={styles.body}>{error}</Text> : null}
    {report ? <View style={{ gap: spacing.md }}>
      <Text style={styles.title}>{report.location}</Text>
      <Text style={styles.body}>{report.verification ?? report.status} | {timestampText(report.createdAt, 'Recently')}</Text>
      <Text style={styles.body}>{report.waterLevel ?? report.roadStatus ?? report.condition ?? ''}</Text>
      <Text style={styles.body}>{report.description}</Text>
      {photo && !imageError ? <Image source={{ uri: photo }} style={styles.photo} resizeMode="contain" onError={() => setImageError(true)} accessibilityLabel="Original submitted report photo" /> : null}
      {imageError ? <Text style={styles.body}>Photo could not be loaded. Check your connection.</Text> : null}
      {!photo && report.photoLocalUri ? <Text style={styles.body}>This older report has no shared photo. The original uploader needs to submit the photo again.</Text> : null}
      <Text style={styles.body}>By {report.reporterName ?? 'Resident'}</Text>
    </View> : null}
  </ScreenContainer>;
}
const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 60 },
  back: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  title: { ...typography.styles.title, fontFamily: fontFamily.semibold, fontSize: 21, color: colors.text.primary },
  body: { ...typography.styles.body, color: colors.text.secondary },
  photo: { width: '100%', height: 380, backgroundColor: colors.neutral[100] },
});
