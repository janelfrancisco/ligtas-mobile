import { newestReportFirst } from '@/services/reportOrder';
import { useEffect, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { backendOperation } from '@/services/backendOperation';
import { colors, fontFamily } from '@/theme';

type RelatedReport = { id: string; location?: string; barangayName?: string; priority?: string; severityLevel?: string; createdAt?: any; submittedAt?: any; description?: string; photoUrl?: string; attachments?: any[]; photos?: any[]; evidence?: any[]; distanceMetres?: number; canGroup?: boolean };
function submissionTime(value: any) {
  const date = new Date(value?.seconds != null || value?._seconds != null ? (value.seconds ?? value._seconds) * 1000 : value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Time not recorded';
}
function evidenceUrls(report: RelatedReport) {
  return [...new Set([report.photoUrl, ...(report.attachments || []), ...(report.photos || []), ...(report.evidence || [])]
    .map(item => typeof item === 'string' ? item : item?.url || item?.photoUrl || item?.uri).filter((url): url is string => typeof url === 'string' && /^https?:\/\//.test(url)))];
}
function EvidencePhoto({ uri, onPress }: { uri: string; onPress: () => void }) {
  const [failed, setFailed] = useState(false);
  return failed ? <View style={[styles.photo, { justifyContent: 'center' }]}><Text style={styles.secondary}>Photo unavailable</Text></View>
    : <Pressable accessibilityRole="button" accessibilityLabel="Enlarge supporting evidence" onPress={onPress}><Image source={{ uri }} style={styles.photo} resizeMode="cover" onError={() => setFailed(true)} /></Pressable>;
}
export function RelatedReportGrouping({ reportId, disabled, onSaved, onBusyChange }: { reportId: string; disabled: boolean; onSaved: () => void; onBusyChange: (busy: boolean) => void }) {
  return <ReportGroupingState key={reportId} reportId={reportId} disabled={disabled} onSaved={onSaved} onBusyChange={onBusyChange} />;
}
function ReportGroupingState({ reportId, disabled, onSaved, onBusyChange }: Parameters<typeof RelatedReportGrouping>[0]) {
  const [reports, setReports] = useState<RelatedReport[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    backendOperation<RelatedReport[]>('reports/' + encodeURIComponent(reportId) + '/related', undefined, 'GET')
      .then(items => { if (active) setReports([...items].sort(newestReportFirst)); })
      .catch(reason => { if (active) { setReports([]); setError(reason.message || 'Related reports could not be loaded.'); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reportId, attempt]);
  const retry = () => {
    setLoading(true); setError(''); setSelected([]);
    setAttempt(value => value + 1);
  };
  const group = () => Alert.alert('Verify & Group Reports?', 'The selected reports will be verified as one incident. Original reports and evidence will be retained.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Verify & Group', onPress: async () => {
      setSaving(true); onBusyChange(true);
      try {
        await backendOperation('reports/' + encodeURIComponent(reportId) + '/incident', { operation: 'group', reportIds: [reportId, ...selected] });
        onSaved();
      } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to save the incident.'); }
      finally { setSaving(false); onBusyChange(false); }
    } },
  ]);
  return <View style={styles.section}>
    <Text style={styles.heading}>Potentially Related Reports</Text>
    <Text style={styles.secondary}>Flood suggestions use saved coverage or matching point locations. Review evidence before grouping.</Text>
    {loading ? <Text style={styles.secondary}>Loading related reports...</Text> : null}
    {error ? <View accessibilityRole="alert"><Text style={styles.error}>{error}</Text><Pressable accessibilityRole="button" onPress={retry}><Text style={styles.link}>Retry</Text></Pressable></View> : null}
    {!loading && !error && !reports.length ? <Text style={styles.secondary}>No potentially related reports found.</Text> : null}
    {reports.map(report => <View key={report.id} style={styles.row}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected.includes(report.id), disabled: disabled || saving || report.canGroup === false }} disabled={disabled || saving || report.canGroup === false}
        onPress={() => setSelected(ids => ids.includes(report.id) ? ids.filter(id => id !== report.id) : [...ids, report.id])} style={styles.selection}>
        <View style={[styles.checkbox, selected.includes(report.id) && styles.checked]}><Text style={styles.checkText}>{selected.includes(report.id) ? '\u2713' : ''}</Text></View>
        <View style={styles.body}><Text style={styles.name}>{report.location || report.barangayName || 'Location not recorded'}</Text>
          <Text style={styles.secondary}>{report.priority || report.severityLevel || 'Severity not recorded'}{report.distanceMetres != null ? ` · ${report.distanceMetres} m` : ''}{report.canGroup === false ? ' · View only' : ''}</Text>
          <Text style={styles.secondary}>{submissionTime(report.createdAt)} (Manila)</Text>
        </View>
      </Pressable>
      {report.description ? <Text style={styles.description}>{report.description}</Text> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>{evidenceUrls(report).map(uri => <EvidencePhoto key={uri} uri={uri} onPress={() => setPhoto(uri)} />)}</ScrollView>
      {!evidenceUrls(report).length ? <Text style={styles.secondary}>No photo attached</Text> : null}
    </View>)}
    {reports.some(report => report.canGroup !== false) ? <Pressable accessibilityRole="button" disabled={!selected.length || disabled || saving} style={[styles.button, (!selected.length || disabled || saving) && { opacity: .45 }]} onPress={group}>
      <Text style={styles.buttonText}>{saving ? 'Saving...' : 'Verify & Group Reports'}{selected.length && !saving ? ` (${selected.length + 1})` : ''}</Text>
    </Pressable> : null}
    <Modal visible={Boolean(photo)} transparent animationType="fade" onRequestClose={() => setPhoto(null)}><View style={styles.viewer}><Pressable accessibilityRole="button" onPress={() => setPhoto(null)} style={styles.close}><Text style={styles.buttonText}>Close photo</Text></Pressable>{photo ? <Image source={{ uri: photo }} style={styles.fullPhoto} resizeMode="contain" /> : null}</View></Modal>
  </View>;
}
const styles = StyleSheet.create({
  section: { marginTop: 16, gap: 10, paddingBottom: 12 }, heading: { fontFamily: fontFamily.semibold, fontSize: 15, color: colors.text.primary },
  secondary: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18, color: colors.text.secondary },
  row: { borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingTop: 12, gap: 8 }, selection: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 }, body: { flex: 1 },
  name: { fontFamily: fontFamily.medium, fontSize: 13, color: colors.text.primary }, description: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18, color: colors.text.primary },
  checkbox: { width: 24, height: 24, borderWidth: 1, borderColor: '#94A3B8', borderRadius: 5, alignItems: 'center', justifyContent: 'center' }, checked: { backgroundColor: colors.primary, borderColor: colors.primary }, checkText: { color: '#FFFFFF', fontSize: 16 },
  photo: { width: 76, height: 64, borderRadius: 6, marginRight: 8 }, button: { backgroundColor: colors.primary, padding: 12, borderRadius: 8, alignItems: 'center' }, buttonText: { fontFamily: fontFamily.semibold, fontSize: 12, color: '#FFFFFF' },
  error: { fontFamily: fontFamily.regular, fontSize: 12, color: '#B91C1C' }, link: { fontFamily: fontFamily.medium, color: colors.primary, paddingVertical: 8 },
  viewer: { flex: 1, backgroundColor: '#000000', paddingTop: 55, paddingBottom: 30 }, close: { padding: 16, alignSelf: 'flex-end' }, fullPhoto: { flex: 1, width: '100%' },
});
