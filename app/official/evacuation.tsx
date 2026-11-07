import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { BarangayOfficialHeader } from '@/components/layout/BarangayOfficialHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import type { EvacuationCenter } from '@/components/map/EvacuationCenterCard';
import { useEvacuationCheckins } from '@/contexts/EvacuationCheckinsContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { watchAttendanceCenters } from '@/services/operationalCache';
import { checkoutAttendance } from '@/services/attendance';
import { SyncStatus } from '@/components/common/SyncStatus';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export default function OfficialEvacuation() {
  const { checkins, checkinsToday } = useEvacuationCheckins();
  const { t } = useLanguage();
  const [centers, setCenters] = useState<EvacuationCenter[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [syncError, setSyncError] = useState('');

  useEffect(() => watchAttendanceCenters(setCenters, () => setSyncError('Unable to refresh centers. Showing saved information.')), []);

  const checkout = (id: string, centerName?: string) => Alert.alert(t('Check out these members?'), t('Their attendance history is kept and the center occupancy is updated.'), [
    { text: t('Cancel'), style: 'cancel' },
    { text: t('Check Out'), onPress: async () => {
      if (busy) return;
      setBusy(id);
      try {
        await checkoutAttendance(id, centerName);
        Alert.alert(t('Check-out saved'), t('The check-out is saved and will sync automatically when a connection is available.'));
      }
      catch (error) { Alert.alert(t('Unable to check out'), t(error instanceof Error ? error.message : 'Please try again.')); }
      finally { setBusy(null); }
    } },
  ]);

  const totals = useMemo(() => {
    const capacity = centers.reduce((sum, center) => sum + (center.capacity ?? 0), 0);
    const occupied = centers.reduce((sum, center) => sum + (center.occupied ?? 0), 0);
    return { capacity, occupied };
  }, [centers]);

  return (
    <ScreenContainer header={<BarangayOfficialHeader />} scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.default}>
      <View style={styles.inner}>
        <Text style={styles.title}>Evacuation Monitoring</Text>
        <SyncStatus />
        {syncError ? <Text style={styles.checkinMeta}>{syncError}</Text> : null}
        <Text style={styles.subtitle}>Track center capacity and QR household check-ins for LGU/barangay response.</Text>

        <View style={styles.summaryRow}>
          <Summary label="Centers" value={centers.length} icon="home-outline" />
          <Summary label="Occupancy" value={`${totals.occupied}/${totals.capacity}`} icon="people-outline" />
          <Summary label="Today" value={checkinsToday} icon="qr-code-outline" />
        </View>

        <Text style={styles.sectionTitle}>Evacuation Centers</Text>
        <View style={styles.list}>
          {centers.map((center) => <CenterCard key={center.id} center={center} checkins={checkins.filter((item) => item.status !== 'checked_out' && (item.evacuationCenterId ? item.evacuationCenterId === center.id : item.evacuationCenter === center.name))} onCheckout={checkout} busyId={busy} />)}
          {!centers.length ? <Empty text="No evacuation centers found." /> : null}
        </View>

        <Text style={styles.sectionTitle}>Recent Check-ins</Text>
        <View style={styles.list}>
          {checkins.slice(0, 8).map((checkin) => (
            <BaseCard key={checkin.id} style={styles.checkinCard}>
              <View style={styles.checkinIcon}><Ionicons name="checkmark-circle-outline" size={22} color="#15803D" /></View>
              <View style={styles.checkinCopy}>
                <Text style={styles.checkinName}>{checkin.householdName ?? checkin.householdId}</Text>
                <Text style={styles.checkinMeta}>{checkin.evacuationCenter}</Text>
                <Text style={styles.checkinMeta}>{checkin.memberIds.length} member{checkin.memberIds.length === 1 ? '' : 's'} recorded</Text>
                {checkin.memberIds.map((id, index) => <Text key={`${checkin.id}-member-${id}`} style={styles.checkinMember}>{checkin.memberNames?.[index] || id}<Text style={styles.checkinMeta}> · {checkin.memberRelationships?.[index] || 'Household member'}</Text></Text>)}
                <Text style={styles.checkinMeta}>{checkin.status === 'checked_out' ? 'Checked out' : 'Currently checked in'}</Text>
              </View>
              {checkin.status !== 'checked_out' ? <Pressable disabled={!!busy} onPress={() => checkout(checkin.id, checkin.evacuationCenter)} accessibilityLabel="Check out household members" style={{ padding: 10 }}>
                <Ionicons name="exit-outline" size={24} color={busy === checkin.id ? colors.text.disabled : colors.primary} />
              </Pressable> : null}
            </BaseCard>
          ))}
          {!checkins.length ? <Empty text="No evacuation check-ins recorded yet." /> : null}
        </View>
      </View>
    </ScreenContainer>
  );
}

function Summary({ label, value, icon }: { label: string; value: number | string; icon: keyof typeof Ionicons.glyphMap }) {
  return (
    <BaseCard style={styles.summaryCard}>
      <View style={styles.summaryIcon}><Ionicons name={icon} size={18} color={colors.primary} /></View>
      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </BaseCard>
  );
}

function CenterCard({ center, checkins, onCheckout, busyId }: { center: EvacuationCenter; checkins: ReturnType<typeof useEvacuationCheckins>['checkins']; onCheckout: (id: string, centerName?: string) => void; busyId: string | null }) {
  const [expanded, setExpanded] = useState(false);
  const fill = center.capacity ? Math.min(center.occupied / center.capacity, 1) : 0;
  return (
    <View style={styles.centerCard}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded((value) => !value)} style={({ pressed }) => [pressed && styles.pressed]}>
        <View style={styles.centerTop}>
          <View style={styles.centerIcon}><Ionicons name="home" size={21} color={colors.primary} /></View>
          <View style={styles.centerCopy}>
            <Text style={styles.centerName}>{center.name}</Text>
            <Text style={styles.centerAddress}>{center.address}</Text>
          </View>
          <View style={styles.centerActions}><Text style={[styles.status, center.status === 'FULL' && styles.full]}>{center.status}</Text><Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.text.secondary} /></View>
        </View>
        <View style={styles.capacityBar}><View style={[styles.capacityFill, { width: `${fill * 100}%` }]} /></View>
        <Text style={styles.capacityText}>{center.occupancy} occupied</Text>
      </Pressable>
      {expanded ? <View style={styles.occupants}><Text style={styles.occupantsTitle}>Currently inside · {checkins.reduce((sum, item) => sum + item.memberIds.length, 0)}</Text>
        {checkins.map((item) => <View key={item.id} style={styles.occupantHousehold}>
          <Text style={styles.occupantHouseholdName}>{item.householdName || item.householdId}</Text>
          {item.memberIds.map((id, index) => <Text key={`${item.id}-${id}`} style={styles.occupantName}>{item.memberNames?.[index] || id}<Text style={styles.occupantRole}> · {item.memberRelationships?.[index] || 'Household member'}</Text></Text>)}
          <Pressable accessibilityRole="button" accessibilityLabel={`Check out ${item.householdName || 'household'}`} disabled={busyId === item.id} onPress={() => onCheckout(item.id, center.name)} style={({ pressed }) => [styles.occupantCheckout, pressed && styles.pressed, busyId === item.id && styles.checkoutDisabled]}>
            <Ionicons name="exit-outline" size={17} color={busyId === item.id ? colors.text.disabled : colors.primary} />
            <Text style={[styles.occupantCheckoutText, busyId === item.id && styles.checkoutDisabledText]}>{busyId === item.id ? 'Checking out…' : 'Check out household'}</Text>
          </Pressable>
        </View>)}
        {!checkins.length ? <Text style={styles.checkinMeta}>No active check-ins at this center.</Text> : null}</View> : null}
    </View>
  );
}

function Empty({ text }: { text: string }) {
  return <BaseCard style={styles.empty}><Ionicons name="information-circle-outline" size={25} color={colors.text.secondary} /><Text style={styles.emptyText}>{text}</Text></BaseCard>;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: 116 },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 25, lineHeight: 32, color: colors.text.primary },
  subtitle: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.secondary, marginTop: 5, marginBottom: 16 },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryCard: { flex: 1, minHeight: 104, padding: 11 },
  summaryIcon: { width: 31, height: 31, borderRadius: radius.full, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  summaryValue: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 21, lineHeight: 27, color: colors.text.primary, marginTop: 8 },
  summaryLabel: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 11, color: colors.text.secondary, marginTop: 2 },
  sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary, marginTop: 22, marginBottom: 10 },
  list: { gap: 10 },
  centerCard: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.default, backgroundColor: colors.surface.default, padding: 14 },
  centerActions: { alignItems: 'center', gap: 8 },
  occupants: { borderTopWidth: 1, borderTopColor: colors.border.default, marginTop: 12, paddingTop: 11, gap: 8 },
  occupantsTitle: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.text.primary },
  occupantHousehold: { borderRadius: radius.md, backgroundColor: '#F6F9FD', padding: 10, gap: 3 },
  occupantHouseholdName: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.primary, marginBottom: 2 },
  occupantName: { ...typography.styles.caption, color: colors.text.primary },
  occupantRole: { color: colors.text.secondary },
  occupantCheckout: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 7, paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.md, borderWidth: 1, borderColor: '#C9DDF8', backgroundColor: '#EAF3FF' },
  occupantCheckoutText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.primary },
  checkoutDisabled: { opacity: .6 },
  checkoutDisabledText: { color: colors.text.secondary },
  centerTop: { flexDirection: 'row', alignItems: 'center' },
  centerIcon: { width: 43, height: 43, borderRadius: 22, backgroundColor: '#EAF3FF', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  centerCopy: { flex: 1, minWidth: 0 },
  centerName: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: colors.text.primary },
  centerAddress: { ...typography.styles.body, fontSize: 13, lineHeight: 18, color: colors.text.secondary, marginTop: 2 },
  status: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 10, color: '#15803D', backgroundColor: '#DCFCE7', borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 4 },
  full: { color: '#B91C1C', backgroundColor: '#FEE2E2' },
  capacityBar: { height: 8, borderRadius: radius.full, backgroundColor: colors.neutral[100], marginTop: 13, overflow: 'hidden' },
  capacityFill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.primary },
  capacityText: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 12, color: colors.text.secondary, marginTop: 7 },
  checkinCard: { flexDirection: 'row', alignItems: 'center', padding: 13 },
  checkinIcon: { width: 38, height: 38, borderRadius: radius.full, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  checkinCopy: { flex: 1 },
  checkinName: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 14, color: colors.text.primary },
  checkinMember: { ...typography.styles.caption, fontSize: 12, color: colors.text.primary, marginTop: 3 },
  checkinMeta: { ...typography.styles.caption, fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  empty: { alignItems: 'center', paddingVertical: 24 },
  emptyText: { ...typography.styles.body, fontSize: 14, color: colors.text.secondary, marginTop: 8, textAlign: 'center' },
  pressed: { opacity: .76 },
});
