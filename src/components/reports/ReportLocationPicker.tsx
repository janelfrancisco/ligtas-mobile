import { snapReportPoint } from '@/services/approvedRoadIssues';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { LocalizedTextInput as TextInput } from '@/components/common/LocalizedTextInput';
import { StatusInfoButton } from '@/components/common/StatusInfoButton';
import { ReportLocationMap } from './ReportLocationMap';
import { hasReportPoint, hasValidReportLocation, localLocationSuggestions, mergeLocationSuggestions, pinnedLocation, reverseReportLocation, searchReportLocations, type LocationSuggestion, type Point, type ReportLocation } from '@/services/reportLocations';
import { colors, fontFamily, radius } from '@/theme';
export function ReportLocationPicker({ value, onChange }: { value: ReportLocation; onChange: (value: ReportLocation) => void }) {
 const [endpoint, setEndpoint] = useState<'A' | 'B'>('A');
 const [open, setOpen] = useState(false); const [notice, setNotice] = useState(''); const [locating, setLocating] = useState(false);
 const [remote, setRemote] = useState<{ query: string; items: LocationSuggestion[]; loading: boolean; error: boolean } | null>(null);
 const revision = useRef(0); const lookup = useRef<AbortController | null>(null);
 const invalidate = useCallback(() => { revision.current++; lookup.current?.abort(); }, []);
 useEffect(() => () => invalidate(), [invalidate]);
 useEffect(() => {
  if (!open || value.address.trim().length < 3) return;
  const controller = new AbortController(); const query = value.address;
  const timer = setTimeout(() => {
   setRemote({ query, items: [], loading: true, error: false });
   searchReportLocations(query, controller.signal).then(items => { if (!controller.signal.aborted) setRemote({ query, items, loading: false, error: false }); })
    .catch(() => { if (!controller.signal.aborted) setRemote({ query, items: [], loading: false, error: true }); });
  }, 700);
  return () => { clearTimeout(timer); controller.abort(); };
 }, [open, value.address]);
 const local = useMemo(() => localLocationSuggestions(value.address), [value.address]);
 const results = useMemo(() => mergeLocationSuggestions(local, remote?.query === value.address ? remote.items : []), [local, remote, value.address]);
 const select = (item: LocationSuggestion) => {
  if (endpoint === 'B' && hasReportPoint(value)) { invalidate(); setOpen(false); Keyboard.dismiss(); onChange({ ...value, endPoint: { latitude: item.latitude, longitude: item.longitude } }); return; }
  invalidate(); setLocating(false); setNotice(''); setOpen(false); Keyboard.dismiss();
  onChange({ endPoint: value.endPoint, address: item.address, latitude: item.latitude, longitude: item.longitude, selectedRoadId: item.selectedRoadId });
 };
 const onPoint = useCallback((requested: Point, pin: 'A' | 'B' = endpoint) => {
  const snapped = snapReportPoint(requested, pin === 'B' ? value.selectedRoadId : undefined);
  const point = snapped?.point ?? requested;
  if (pin === 'B' && hasReportPoint(value)) { invalidate(); setLocating(false); setOpen(false); Keyboard.dismiss(); setNotice(snapped ? '' : 'Move B closer to the affected road.'); onChange({ ...value, endPoint: point }); return; }
  invalidate(); setLocating(false); const current = revision.current; const controller = new AbortController(); lookup.current = controller;
  Keyboard.dismiss(); setOpen(false); setNotice(''); onChange({ ...pinnedLocation(point), endPoint: value.endPoint, selectedRoadId: snapped?.roadId });
  reverseReportLocation(point, controller.signal).then(next => {
   if (revision.current === current) onChange({ ...next, endPoint: value.endPoint, selectedRoadId: snapped?.roadId });
  }).catch(() => { if (revision.current === current) setNotice('Address lookup unavailable. Your pin was kept.'); });
 }, [invalidate, onChange, endpoint, value]);
 const locate = async () => {
  invalidate(); const current = revision.current; setLocating(true); setNotice('');
  try {
   const permission = await Location.requestForegroundPermissionsAsync();
   if (revision.current !== current) return;
   if (!permission.granted) { setNotice('Location permission was declined. Search or tap the map instead.'); return; }
   let timer: ReturnType<typeof setTimeout> | undefined;
   const position = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('GPS took too long. Search or tap the map instead.')), 15000); })]).finally(() => clearTimeout(timer));
   if (revision.current !== current) return;
   const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
   if (!hasReportPoint({ address: '', ...point })) { setNotice('Your GPS position is outside Balagtas. Search or tap the incident location inside Balagtas.'); return; }
   onPoint(point);
  } catch (error) { if (revision.current === current) setNotice(error instanceof Error ? error.message : 'GPS unavailable. Search or tap the map instead.'); }
  finally { if (revision.current === current) setLocating(false); }
 };
 return <View style={styles.section}>
  <Text style={styles.label}>Location</Text>
  <TextInput accessibilityLabel="Report location search" placeholder="Search a road, street or landmark in Balagtas" value={value.address} style={styles.input}
   onFocus={() => { if (!hasReportPoint(value)) setOpen(true); }}
   onChangeText={address => { setEndpoint('A'); invalidate(); setLocating(false); setNotice(''); setOpen(true); onChange({ address }); }} />
  {open ? <View style={styles.box}>
   <View style={styles.listHeader}><Text style={styles.help}>Balagtas locations</Text><Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={styles.smallButton}><Text style={styles.link}>Close</Text></Pressable></View>
   <ScrollView style={styles.list} nestedScrollEnabled keyboardShouldPersistTaps="always" showsVerticalScrollIndicator>
    {results.map(item => <Pressable key={item.id} accessibilityRole="button" onPress={() => select(item)} style={styles.suggestion}><Text style={styles.name}>{item.address}</Text><Text style={styles.help}>{item.kind} · {item.detail}</Text></Pressable>)}
    {!results.length ? <Text style={styles.message}>{value.address.trim().length < 2 ? 'Type at least two letters, or place a pin on the map.' : 'No matching saved locations yet. Try another street or landmark, or tap the map.'}</Text> : null}
   </ScrollView>
   {remote?.query === value.address && remote.loading ? <ActivityIndicator size="small" color={colors.primary} /> : null}
   {remote?.query === value.address && remote.error ? <Text style={styles.message}>Online search unavailable. Saved roads and manual pins still work.</Text> : null}
  </View> : null}
  <View style={styles.actions}><Pressable accessibilityRole="button" disabled={locating} onPress={locate} style={styles.smallButton}><Text style={styles.link}>{locating ? 'Finding your location…' : 'Use my location'}</Text></Pressable>
   {value.address ? <Pressable accessibilityRole="button" onPress={() => { invalidate(); setEndpoint('A'); setNotice(''); setLocating(false); onChange({ address: '' }); setOpen(true); }} style={styles.smallButton}><Text style={styles.link}>Clear</Text></Pressable> : null}</View>
  <View style={styles.actions}>
   {(['A', 'B'] as const).map(pin => <Pressable key={pin} accessibilityRole="button" accessibilityState={{ selected: endpoint === pin }} disabled={pin === 'B' && !hasReportPoint(value)} onPress={() => { invalidate(); setLocating(false); setNotice(''); setEndpoint(pin); }} style={styles.smallButton}><Text style={styles.link}>{endpoint === pin ? '* ' : ''}{pin === 'A' ? 'A — Start' : 'B — End'}</Text></Pressable>)}
   {value.endPoint ? <Pressable accessibilityRole="button" style={styles.smallButton} onPress={() => { invalidate(); setEndpoint('A'); setNotice(''); onChange({ ...value, endPoint: undefined }); }}><Text style={styles.link}>Remove B</Text></Pressable> : null}
   <StatusInfoButton label="Report map help" icon="information-circle-outline" message="Tap the map to place A. For a stretch of road, select B and tap its end. Drag either pin to adjust it. The line marks the reported stretch." />
  </View>
  <View style={styles.map}><ReportLocationMap value={value} endpoint={endpoint} onPoint={onPoint} onEndpoint={(point, pin) => { setEndpoint(pin); onPoint(point, pin); }} onError={setNotice} /></View>
  {!hasReportPoint(value) ? <Text style={styles.help}>Add point A to submit.</Text> : null}
  {value.endPoint && !hasValidReportLocation(value) ? <Text style={styles.help}>Choose two distinct points inside Balagtas.</Text> : null}
  {notice ? <Text accessibilityLiveRegion="polite" style={styles.help}>{notice}</Text> : null}
  <Text style={styles.credit}>Place search: © OpenStreetMap contributors · Photon</Text>
 </View>;
}
const styles = StyleSheet.create({
 section: { gap: 6 }, label: { fontFamily: fontFamily.semibold, fontSize: 14, color: colors.text.primary, marginTop: 4 },
 input: { minHeight: 46, borderRadius: radius.md, backgroundColor: colors.surface.elevated, padding: 12, fontSize: 13, color: colors.text.primary },
 box: { borderWidth: 1, borderColor: '#D6E3FB', borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface.default },
 listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingLeft: 12 }, list: { maxHeight: 200 },
 smallButton: { padding: 10, minHeight: 44, justifyContent: 'center' }, actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' }, link: { color: colors.primary, fontSize: 13, fontFamily: fontFamily.medium },
 suggestion: { padding: 12, minHeight: 56, borderTopWidth: 1, borderTopColor: '#edf2f7', gap: 3 }, name: { color: colors.text.primary, fontSize: 13, fontFamily: fontFamily.medium },
 help: { fontSize: 12, lineHeight: 17, color: colors.text.secondary }, message: { padding: 12, fontSize: 12, color: colors.text.secondary }, map: { height: 240, borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: '#D6E3FB' }, credit: { fontSize: 10, color: colors.text.secondary },
});
