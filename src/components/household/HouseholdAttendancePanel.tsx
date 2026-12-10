import { MemberAttendanceRow } from './MemberAttendanceRow';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import * as Network from 'expo-network';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { BaseCard } from '@/components/cards/BaseCard';
import { backendOperation } from '@/services/backendOperation';
import { watchAttendanceCenters } from '@/services/operationalCache';
import { useAuth } from '@/contexts/AuthContext';
import type { HouseholdAttendance } from '@/services/householdAttendance';
import { isForegroundTransition } from '@/services/accountActivity';
import { reportBarangayLabel } from '@/services/reportPresentation';
import { colors, fontFamily, radius, spacing } from '@/theme';

export function HouseholdAttendancePanel({ householdId }: { householdId: string }) {
  const { user } = useAuth();
  const [data, setData] = useState<HouseholdAttendance | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(true);
  useEffect(() => {
    if (!user?.id) return;
    let active = true, busy = false, queued = false, verified = false, catalog = '';
    const key = 'ligtas:household-attendance:' + user.id + ':' + householdId;
    void AsyncStorage.getItem(key).then(value => { if (active && !verified && value) { setData(JSON.parse(value)); setError('Showing saved attendance until verified online.'); } }).catch(() => undefined);
    const refresh = () => {
      if (!active) return;
      if (busy) { queued = true; return; }
      busy = true;
      void backendOperation<HouseholdAttendance>('households/' + encodeURIComponent(householdId) + '/attendance', undefined, 'GET')
        .then(result => { if (active) { verified = true; setData(result); setError(''); void AsyncStorage.setItem(key, JSON.stringify(result)).catch(() => undefined); } })
        .catch(reason => { if (active) { if ([401,403].includes(reason.status)) { verified = true; setData(null); void AsyncStorage.removeItem(key).catch(() => undefined); } setError('Unable to verify current attendance. Saved information may be out of date.'); } })
        .finally(() => { busy = false; if (queued && active) { queued = false; refresh(); } });
    };
    refresh();
    const stop = watchAttendanceCenters(centers => { const next = centers.map(center => [center.id,center.occupied,center.status,center.attendanceRevision].join(':')).join('|'); if (catalog && catalog !== next) refresh(); catalog = next; }, () => undefined);
    let connected: boolean | null = null, previousState = AppState.currentState;
    const network = Network.addNetworkStateListener(state => {
      const next = state.isConnected === false || state.isInternetReachable === false ? false : state.isConnected === true ? true : null;
      if (next === true && connected !== true) refresh();
      if (next !== null) connected = next;
    });
    const app = AppState.addEventListener('change', state => { if (isForegroundTransition(previousState,state)) refresh(); previousState = state; });
    return () => { active = false; stop(); network.remove(); app.remove(); };
  }, [user?.id, householdId, attempt]);
  return <BaseCard style={styles.card}>
    <Pressable style={styles.heading} accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)}>
      <Text accessibilityRole="header" style={styles.title}>Evacuation Status</Text>
      {data ? <Text style={styles.count}>{data.checkedInCount} / {data.totalMembers} checked in</Text> : null}
      <Text style={styles.count}>{expanded ? 'Hide members' : 'Show members'}</Text>
    </Pressable>
    {error ? <Text accessibilityRole="alert" style={styles.message}>{error}</Text>
      : !data ? <Text style={styles.meta}>Attendance has not been verified.</Text> : null}
    {data ? <>
      <View style={styles.summary}>
        <Text translate={false} style={styles.householdName}>{data.name}</Text>
        <Text style={styles.meta}>{data.displayId || data.id} · {data.barangayId ? reportBarangayLabel(data.barangayId) : 'Barangay not recorded'}</Text>
        {data.head ? <Text style={styles.meta}>Household head: {data.head}</Text> : null}
      </View>
      {expanded && data.members.map(member => <MemberAttendanceRow key={member.id} member={member} />)}
    </> : null}
    <Pressable accessibilityRole="button" onPress={() => setAttempt(value => value + 1)}
      style={({ pressed }) => [styles.refresh, pressed && styles.pressed]}>
      <Text style={styles.refreshText}>Refresh attendance</Text>
    </Pressable>
  </BaseCard>;
}

const styles = StyleSheet.create({
  card: { marginTop: spacing.md, padding: spacing.md, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.lg },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.primary },
  count: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 18, color: colors.primary, backgroundColor: '#EFF6FF',
    borderRadius: radius.full, paddingHorizontal: 9, paddingVertical: 4 },
  summary: { gap: spacing.xs, paddingVertical: spacing.sm },
  householdName: { fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 20, color: colors.text.primary },
  meta: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19, color: colors.text.secondary },
  message: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19, color: '#92400E', marginTop: spacing.sm },
  refresh: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: 12,
    borderRadius: radius.md, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EFF6FF' },
  refreshText: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 19, color: colors.primary },
  pressed: { opacity: 0.8 },
});
