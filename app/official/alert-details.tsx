import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { BarangayOfficialHeader } from '@/components/layout/BarangayOfficialHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useOfficialAlerts } from '@/contexts/OfficialAlertsContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { publishOfficialAlert } from '@/services/officialAlerts';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

const priorityStyle = { Critical: { background: '#FDEEEE', color: colors.danger }, High: { background: '#FFF4E5', color: '#D97706' }, Normal: { background: '#EAF3FF', color: colors.primary } } as const;

export default function OfficialAlertDetails() {
  const { alertId } = useLocalSearchParams<{ alertId?: string }>();
  const { canManageAlerts, getAlert, markAsRead } = useOfficialAlerts();
  const { t } = useLanguage();
  const [publishing, setPublishing] = useState(false);
  const alert = typeof alertId === 'string' ? getAlert(alertId) : undefined;
  useEffect(() => { if (alert && !alert.isRead) markAsRead(alert.id); }, [alert, markAsRead]);
  const publish = async () => {
    if (!alert) return;
    setPublishing(true);
    try {
      await publishOfficialAlert(alert.id);
      Alert.alert(t('Alert published'), t('Residents in the selected coverage area can now see this alert.'));
    } catch (error) {
      Alert.alert(t('Publish failed'), t(error instanceof Error ? error.message : 'Unable to publish alert.'));
    } finally {
      setPublishing(false);
    }
  };

  return <ScreenContainer bottomSafeArea={false} header={<BarangayOfficialHeader />} scrollable contentContainerStyle={s.content} backgroundColor={colors.background.default}><View style={s.inner}><Pressable onPress={() => router.back()} style={s.back} accessibilityRole="button"><Ionicons name="arrow-back" size={20} color={colors.primary} /><Text style={s.backText}>Back</Text></Pressable>{!alert ? <View style={s.empty}><Text style={s.emptyTitle}>Alert not found.</Text><Text style={s.emptyText}>This alert may no longer be available.</Text></View> : <><Text style={s.screenTitle}>Alert Details</Text><Text style={s.category}>{alert.category.toUpperCase()}</Text><Text style={s.title}>{alert.title}</Text><View style={[s.priority, { backgroundColor: priorityStyle[alert.priority].background }]}><Ionicons name={alert.priority === 'Critical' ? 'alert-circle' : alert.priority === 'High' ? 'warning' : 'information-circle'} size={15} color={priorityStyle[alert.priority].color} /><Text style={[s.priorityText, { color: priorityStyle[alert.priority].color }]}>{alert.priority.toUpperCase()}</Text></View><BaseCard style={s.infoCard}><Info icon="business-outline" label="Issued by" value={alert.issuedBy} /><Info icon="calendar-outline" label="Date" value={alert.date} /><Info icon="radio-outline" label="Status" value={alert.status} /><Info icon="map-outline" label="Coverage" value={alert.affectedAreas.length ? alert.affectedAreas.join(', ') : 'All barangays in Balagtas'} last /></BaseCard><Text style={s.section}>Message</Text><Text style={s.message}>{alert.message}</Text>{canManageAlerts && alert.status === 'Draft' ? <Pressable disabled={publishing} onPress={publish} style={[s.publishButton, publishing && s.disabled]} accessibilityRole="button"><Ionicons name="send" size={17} color={colors.text.inverse} /><Text style={s.publishText}>{publishing ? 'Publishing...' : 'Publish Alert'}</Text></Pressable> : null}</>}</View></ScreenContainer>;
}
function Info({ icon, label, value, last = false }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; last?: boolean }) { return <View style={[s.info, !last && s.rule]}><Ionicons name={icon} size={19} color={colors.primary} /><View style={s.infoCopy}><Text style={s.infoLabel}>{label}</Text><Text style={s.infoValue}>{value}</Text></View></View>; }
const s = StyleSheet.create({ content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.lg }, inner: { width: '100%', maxWidth: 560, alignSelf: 'center' }, back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 38, marginBottom: 10 }, backText: { ...typography.styles.button, color: colors.primary }, screenTitle: { ...typography.styles.title, fontFamily: fontFamily.bold, color: colors.text.primary, marginBottom: 17 }, category: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 11, letterSpacing: .5, color: colors.primary }, title: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 25, lineHeight: 33, color: colors.text.primary, marginTop: 5, marginBottom: 12 }, priority: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, borderRadius: radius.full, paddingHorizontal: 9, paddingVertical: 5, marginBottom: 18 }, priorityText: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 11, letterSpacing: .35 }, infoCard: { paddingVertical: 0, marginBottom: 22 }, info: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 14 }, rule: { borderBottomWidth: 1, borderBottomColor: colors.border.default }, infoCopy: { flex: 1 }, infoLabel: { ...typography.styles.caption, fontFamily: fontFamily.medium, color: colors.text.secondary }, infoValue: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 20, color: colors.text.primary, marginTop: 2 }, section: { ...typography.styles.body, fontFamily: fontFamily.bold, fontSize: 17, color: colors.text.primary, marginBottom: 8 }, message: { ...typography.styles.body, fontSize: 15, lineHeight: 24, color: colors.text.secondary }, publishButton: { minHeight: 46, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7, marginTop: 20 }, publishText: { ...typography.styles.button, color: colors.text.inverse }, disabled: { opacity: .6 }, empty: { alignItems: 'center', paddingTop: 90 }, emptyTitle: { ...typography.styles.title, fontFamily: fontFamily.bold, color: colors.text.primary }, emptyText: { ...typography.styles.body, color: colors.text.secondary, marginTop: 7, textAlign: 'center' } });
