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
    // Poll while the app is in use so a transient connectivity change is retried
    // within the paper's 15-second synchronization target.
    const timer = setInterval(flush, 10000);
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
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let active = true;
    setJobs([]);
    setOffline(false);
    if (!user?.id) return;
    const refresh = () => { void listOutbox(user.id).then((items) => { if (active) setJobs(items); }).catch(() => undefined); };
    const updateNetwork = (state: Awaited<ReturnType<typeof Network.getNetworkStateAsync>>) => {
      const disconnected = state.isConnected === false || state.isInternetReachable === false;
      if (active) setOffline(disconnected);
      if (!disconnected) void flushOutbox().catch(() => undefined);
    };
    refresh();
    void Network.getNetworkStateAsync().then(updateNetwork).catch(() => undefined);
    const stop = watchOutbox(refresh);
    const network = Network.addNetworkStateListener(updateNetwork);
    return () => { active = false; stop(); network.remove(); };
  }, [user?.id]);
  const act = async (job: OutboxJob, discard: boolean) => {
    try { await (discard ? discardOutbox(job) : retryOutbox(job)); }
    catch (error) { Alert.alert(t('Unable to update'), t(error instanceof Error ? error.message : 'Please try again.')); }
  };
  return <View>
    {offline ? <Text style={{ color: colors.text.secondary, paddingVertical: 8 }}>{t('Offline. New reports and evacuation attendance are saved on this device and will upload when internet returns.')}</Text> : null}
    {jobs.map((job) => <View key={job.id} style={{ paddingVertical: 10, gap: 6 }}>
    <Text style={{ color: job.failed ? colors.danger : colors.text.secondary }}>{t(job.kind === 'report' ? 'Report' : job.kind === 'checkout' ? 'Evacuation check-out' : 'Evacuation check-in')}: {job.payload.input?.location ?? job.payload.evacuationCenter ?? ''}</Text>
    <Text>{job.error ?? 'Saved on this device. Waiting to upload.'}</Text>
    {job.failed ? <View style={{ flexDirection: 'row', gap: 20 }}>
      <Pressable onPress={() => act(job, false)}><Text style={{ color: colors.primary }}>Retry</Text></Pressable>
      <Pressable onPress={() => Alert.alert(t('Remove unsent record?'), t('This removes the saved item from this device.'), [{ text: t('Cancel') }, { text: t('Remove'), style: 'destructive', onPress: () => { void act(job, true); } }])}><Text style={{ color: colors.danger }}>Remove</Text></Pressable>
    </View> : null}
  </View>)}
  </View>;
}
