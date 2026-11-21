import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Alert, AppState, Pressable, StyleSheet, View } from 'react-native';
import * as Network from 'expo-network';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { discardOutbox, flushOutbox, listOutbox, retryOutbox, watchOutbox, type OutboxJob } from '@/services/outbox';
import { colors, fontFamily, radius } from '@/theme';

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
  return user?.id ? <AccountSyncStatus key={user.id} uid={user.id} /> : null;
}

function AccountSyncStatus({ uid }: { uid: string }) {
  const [jobs, setJobs] = useState<OutboxJob[]>([]);
  useEffect(() => {
    let active = true;
    const refresh = () => { void listOutbox(uid).then((items) => { if (active) setJobs(items); }).catch(() => undefined); };
    refresh(); const stop = watchOutbox(refresh);
    return () => { active = false; stop(); };
  }, [uid]);
  return jobs.length ? <View style={styles.list}>{jobs.map((job) => <QueuedItem key={job.id} job={job} />)}</View> : null;
}

function QueuedItem({ job }: { job: OutboxJob }) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const kind = job.kind === 'report' ? 'Report' : 'Attendance';
  const status = job.resolved === 'already_checked_in' ? 'Already checked in' : job.resolved ? 'Attendance already processed' : job.failed ? 'Upload failed' : 'Pending upload';
  const color = job.failed ? colors.danger : colors.primary;
  const location = job.payload.input?.location ?? job.payload.evacuationCenter;
  const act = async (discard: boolean) => {
    setBusy(true);
    try { await (discard ? discardOutbox(job) : retryOutbox(job)); }
    catch (error) { Alert.alert(t('Unable to update'), t(error instanceof Error ? error.message : 'Please try again.')); }
    finally { setBusy(false); }
  };
  return <View style={styles.item}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`${t(kind)} · ${t(status)}`} onPress={() => setExpanded(!expanded)} style={styles.summary}>
      <Ionicons name={job.failed ? 'alert-circle-outline' : 'cloud-upload-outline'} size={19} color={color} />
      <Text style={[styles.status, { color }]}>{kind} · {status}</Text>
      <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={color} />
    </Pressable>
    {expanded ? <View style={styles.details}>
      {typeof location === 'string' && location ? <Text style={styles.copy} translate={false}>{location}</Text> : null}
      <Text style={styles.copy}>{job.error ?? 'Saved on this device. Waiting to upload.'}</Text>
      {job.resolved ? <Pressable accessibilityRole="button" disabled={busy} style={styles.action} onPress={() => act(true)}><Text style={{ color: colors.primary }}>Dismiss</Text></Pressable> : job.failed ? <View style={styles.actions}>
        <Pressable accessibilityRole="button" disabled={busy} style={styles.action} onPress={() => act(false)}><Text style={{ color: colors.primary }}>Retry</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={busy} style={styles.action} onPress={() => Alert.alert(t('Remove unsent record?'), t('This removes the saved item from this device.'), [{ text: t('Cancel') }, { text: t('Remove'), style: 'destructive', onPress: () => { void act(true); } }])}><Text style={{ color: colors.danger }}>Remove</Text></Pressable>
      </View> : null}
    </View> : null}
  </View>;
}

const styles = StyleSheet.create({
  list: { gap: 6 },
  item: { borderRadius: radius.md, backgroundColor: colors.background.muted },
  summary: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, gap: 8 },
  status: { flex: 1, fontFamily: fontFamily.semibold, fontSize: 13 },
  details: { paddingHorizontal: 12, paddingBottom: 8, gap: 4 },
  copy: { color: colors.text.secondary, fontSize: 13 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  action: { minHeight: 44, justifyContent: 'center' },
});
