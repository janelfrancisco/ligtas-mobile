import { useEffect, useState } from 'react';
import { Alert, AppState, Pressable, View } from 'react-native';
import * as Network from 'expo-network';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { discardOutbox, flushOutbox, listOutbox, retryOutbox, watchOutbox, type OutboxJob } from '@/services/outbox';
import { colors } from '@/theme';

export function OutboxSync() {
  const { user } = useAuth();
  useEffect(() => {
    if (!user?.id) return;
    const flush = () => { void flushOutbox().catch(() => undefined); };
    flush();
    const timer = setInterval(flush, 20000);
    const network = Network.addNetworkStateListener(flush);
    const state = AppState.addEventListener('change', (value) => { if (value === 'active') flush(); });
    return () => { clearInterval(timer); network.remove(); state.remove(); };
  }, [user?.id]);
  return null;
}
export function SyncStatus() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [jobs, setJobs] = useState<OutboxJob[]>([]);
  useEffect(() => {
    let active = true;
    setJobs([]);
    if (!user?.id) return;
    const refresh = () => { void listOutbox(user.id).then((items) => { if (active) setJobs(items); }).catch(() => undefined); };
    refresh(); const stop = watchOutbox(refresh);
    return () => { active = false; stop(); };
  }, [user?.id]);
  const act = async (job: OutboxJob, discard: boolean) => {
    try { await (discard ? discardOutbox(job) : retryOutbox(job)); }
    catch (error) { Alert.alert(t('Unable to update'), t(error instanceof Error ? error.message : 'Please try again.')); }
  };
  return <View>{jobs.map((job) => <View key={job.id} style={{ paddingVertical: 10, gap: 6 }}>
    <Text style={{ color: job.failed ? colors.danger : colors.text.secondary }}>{job.kind === 'report' ? 'Report' : 'Attendance'}: {job.payload.input?.location ?? job.payload.evacuationCenter ?? ''}</Text>
    <Text>{job.error ?? 'Saved on this device. Waiting to upload.'}</Text>
    {job.failed ? <View style={{ flexDirection: 'row', gap: 20 }}>
      <Pressable onPress={() => act(job, false)}><Text style={{ color: colors.primary }}>Retry</Text></Pressable>
      <Pressable onPress={() => Alert.alert(t('Remove unsent record?'), t('This removes the saved item from this device.'), [{ text: t('Cancel') }, { text: t('Remove'), style: 'destructive', onPress: () => { void act(job, true); } }])}><Text style={{ color: colors.danger }}>Remove</Text></Pressable>
    </View> : null}
  </View>)}</View>;
}
