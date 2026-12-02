import { useEffect, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';
import * as Network from 'expo-network';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { BaseCard } from '@/components/cards/BaseCard';
import { backendOperation } from '@/services/backendOperation';
import { watchAttendanceCenters } from '@/services/operationalCache';
import { useAuth } from '@/contexts/AuthContext';
import type { HouseholdAttendance } from '@/services/householdAttendance';
import { isForegroundTransition } from '@/services/accountActivity';

const time = (value: number | null) => value === null ? 'Time not recorded' : new Date(value).toLocaleString();
export function HouseholdAttendancePanel({ householdId }: { householdId: string }) {
  const { user } = useAuth();
  const [data, setData] = useState<HouseholdAttendance | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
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
  return <BaseCard>
    <Text style={{fontWeight:'600'}}>Evacuation Status</Text>
    {data ? <Text>{data.checkedInCount} / {data.totalMembers} members checked in</Text> : <Text>Attendance has not been verified.</Text>}
    {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    {data?.members.map(member => <View key={member.id} style={{paddingVertical:8}}>
      <Text translate={false}>{member.name}</Text><Text>{member.status}</Text>
      {member.centerName ? <Text translate={false}>{member.centerName}</Text> : null}
      {member.checkedInAt !== null ? <Text>Check-in: {time(member.checkedInAt)}</Text> : null}
      {member.checkedOutAt !== null ? <Text>Check-out: {time(member.checkedOutAt)}</Text> : null}
      {member.requiresReview ? <Text>Attendance needs administrator review.</Text> : null}
      {member.history.length > 1 ? <Text translate={false}>{member.history.slice(1).map(event => `${event.centerName}: ${time(event.checkedInAt)} — ${event.active ? 'Checked In' : 'Checked Out: ' + time(event.checkedOutAt)}`).join('\n')}</Text> : null}
    </View>)}
    <Pressable accessibilityRole="button" onPress={() => setAttempt(value => value + 1)}><Text>Refresh attendance</Text></Pressable>
  </BaseCard>;
}
