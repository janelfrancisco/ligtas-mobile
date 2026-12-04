import { MemberAttendanceRow } from '@/components/household/MemberAttendanceRow';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { BarangayOfficialHeader } from '@/components/layout/BarangayOfficialHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import type { EvacuationCenter } from '@/components/map/EvacuationCenterCard';
import { useEvacuationCheckins } from '@/contexts/EvacuationCheckinsContext';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { watchAttendanceCenters } from '@/services/operationalCache';
import { checkoutAttendance, checkoutHousehold, previewHouseholdCheckout, type HouseholdCheckoutPreview } from '@/services/attendance';
import { availableCenterSpace, centerOccupancyPercentage, centerStatusLabel } from '@/services/evacuationCenterMetrics';
import { SyncStatus } from '@/components/common/SyncStatus';
import { TextButton } from '@/components/buttons/TextButton';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { activeHouseholdsAtCenter, attendanceCheckoutHistory, type ActiveHousehold } from '@/services/activeHouseholds';
import { normalizeCenterBarangay } from '@/services/checkinCenterDirectory';
import { reportBarangayLabel } from '@/services/reportPresentation';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type CheckoutConfirmation = { centerId: string; householdName: string; preview: HouseholdCheckoutPreview };

export default function OfficialEvacuation() {
  const { user } = useAuth();
  return <EvacuationMonitoring key={JSON.stringify([user?.id, user?.role, user?.barangayId])} />;
}

function EvacuationMonitoring() {
  const { user } = useAuth();
  const { checkins, recent, checkinsToday } = useEvacuationCheckins();
  const { t } = useLanguage();
  const [centers, setCenters] = useState<EvacuationCenter[]>([]);
  const [busy, setBusy] = useState(false);
  const checkoutBusy = useRef(false);
  const [confirmation, setConfirmation] = useState<CheckoutConfirmation | null>(null);
  const [syncError, setSyncError] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const history = useMemo(() => attendanceCheckoutHistory(checkins), [checkins]);

  useEffect(() => watchAttendanceCenters(setCenters, () => setSyncError('Unable to refresh centers. Showing saved information.')), []);

  const runCheckout = async (operation: () => Promise<void>) => {
    if (checkoutBusy.current) return;
    checkoutBusy.current = true;
    setBusy(true);
    try { await operation(); }
    catch (error) { Alert.alert(t('Unable to check out'), t(error instanceof Error ? error.message : 'Please try again.')); }
    finally { checkoutBusy.current = false; setBusy(false); }
  };

  const checkout = (recordId: string, memberId: string) => Alert.alert(t('Check out this member?'), t('Only the selected member will be checked out. Their attendance history is kept.'), [
    { text: t('Cancel'), style: 'cancel' },
    { text: t('Check Out'), onPress: () => runCheckout(() =>
      checkoutAttendance(recordId, checkins.find(item => item.id === recordId)?.evacuationCenterId, [memberId])) },
  ]);

  const reviewHouseholdCheckout = (centerId: string, household: ActiveHousehold) => runCheckout(async () => {
    const preview = await previewHouseholdCheckout(centerId, household.id);
    if (!preview.members.length) {
      Alert.alert(t('No members are currently checked in.'));
      return;
    }
    setConfirmation({ centerId, householdName: household.name, preview });
  });

  const confirmHouseholdCheckout = (selection: CheckoutConfirmation) => runCheckout(async () => {
    const { centerId, preview } = selection;
    try {
      const result = await checkoutHousehold(centerId, preview.householdId, preview.confirmation);
      setConfirmation(null);
      Alert.alert(t(result.status === 'checked_out' ? 'Household checked out' : 'Household checkout already processed'));
    } catch (error) {
      if ([401, 403, 409].includes((error as { status?: number })?.status ?? 0)) setConfirmation(null);
      throw error;
    }
  });

  const assignedBarangay = normalizeCenterBarangay(user?.barangayId);
  const totals = useMemo(() => {
    const capacity = centers.reduce((sum, center) => sum + (center.capacity ?? 0), 0);
    const occupied = centers.reduce((sum, center) => sum + (center.occupied ?? 0), 0);
    return { capacity, occupied };
  }, [centers]);

  return (
    <ScreenContainer bottomSafeArea={false} header={<BarangayOfficialHeader />} scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.muted}>
      <View style={styles.inner}>
        <Text style={styles.title}>Evacuation Monitoring</Text>
        <SyncStatus />
        {syncError ? <Text style={styles.checkinMeta}>{syncError}</Text> : null}

        <View style={styles.summaryRow}>
          <Summary label="Centers" value={centers.length} icon="home-outline" />
          <Summary label="Occupancy" value={totals.occupied} icon="people-outline" />
          <Summary label="Today" value={checkinsToday} icon="qr-code-outline" />
        </View>

        <Text style={styles.sectionTitle}>Evacuation Centers</Text>
        <View style={styles.list}>
          {centers.map(center => {
            const checkoutAllowed = user?.role === 'LGU_ADMIN' || (user?.role === 'BARANGAY_OFFICIAL' && !!assignedBarangay
              && assignedBarangay === normalizeCenterBarangay(center.barangay));
            return <CenterCard key={center.id} center={center} households={activeHouseholdsAtCenter(checkins, center.id)} busy={busy}
              onCheckout={checkout} onHouseholdCheckout={checkoutAllowed ? household => reviewHouseholdCheckout(center.id, household) : undefined} />;
          })}
          {!centers.length ? <Empty text="No evacuation centers found." /> : null}
        </View>

        <Text style={styles.sectionTitle}>Recent Check-ins</Text>
        <View style={styles.list}>
          {recent.slice(0, 8).map((checkin) => (
            <BaseCard key={checkin.id} style={styles.checkinCard}>
              <View style={styles.checkinIcon}><Ionicons name="checkmark-circle-outline" size={22} color="#15803D" /></View>
              <View style={styles.checkinCopy}>
                <Text style={styles.checkinName}>{checkin.householdName ?? checkin.householdId}</Text>
                <Text style={styles.checkinMeta}>{checkin.evacuationCenter}</Text>
                <Text style={styles.checkinMeta}>{checkin.memberIds.length} member{checkin.memberIds.length === 1 ? '' : 's'} recorded</Text>
                <Text style={[styles.attendanceStatus, checkin.status === 'checked_out' && styles.attendanceStatusOut]}>{checkin.status === 'checked_out' ? 'Checked out' : 'Currently checked in'}</Text>
              </View>
              {checkin.status !== 'checked_out' ? <View>{checkin.memberIds.map((id,index) => <TextButton key={id} title={'Check out ' + (checkin.memberNames?.[index] ?? id)} disabled={busy} onPress={() => checkout(checkin.id,id)} />)}</View> : null}
            </BaseCard>
          ))}
          {!recent.length ? <Empty text="No check-ins in the past 24 hours." /> : null}
        </View>
        <TextButton title={showHistory ? 'Hide check-out history' : 'Show check-out history'} onPress={() => setShowHistory(value => !value)} />
        {showHistory ? <View style={styles.list}>
          {history.map(stay => <BaseCard key={stay.recordId + ':' + stay.memberId}>
            <Text translate={false}>{stay.name} · {stay.household}</Text><Text translate={false}>{stay.center}</Text>
            <Text>Checked Out</Text>
            <Text>Check-in: {stay.checkedInAt === null ? 'Time not recorded' : new Date(stay.checkedInAt).toLocaleString()}</Text>
            <Text>Check-out: {stay.checkedOutAt === null ? 'Time not recorded' : new Date(stay.checkedOutAt).toLocaleString()}</Text>
          </BaseCard>)}
          {!history.length ? <Empty text="No check-out history recorded." /> : null}
        </View> : null}
      </View>
      {confirmation ? <HouseholdCheckoutDialog confirmation={confirmation} busy={busy} onCancel={() => setConfirmation(null)}
        onConfirm={() => confirmHouseholdCheckout(confirmation)} /> : null}
    </ScreenContainer>
  );
}

function Summary({ label, value, icon }: { label: string; value: number | string; icon: keyof typeof Ionicons.glyphMap }) {
  return (
    <BaseCard style={styles.summaryCard}>
      <View style={styles.summaryIcon}><Ionicons name={icon} size={18} color={colors.primary} /></View>
      <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </BaseCard>
  );
}

type HouseholdActions = {
  busy: boolean;
  onCheckout: (recordId: string, memberId: string) => void;
  onHouseholdCheckout?: (household: ActiveHousehold) => void;
};

function CenterCard({ center, households, ...actions }: HouseholdActions & { center: EvacuationCenter; households: ActiveHousehold[] }) {
  const [expanded, setExpanded] = useState(false);
  const fill = centerOccupancyPercentage(center.capacity, center.occupied) / 100;
  return (
    <View style={styles.centerCard}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded((current) => !current)}
        style={({ pressed }) => pressed && styles.pressed}>
      <View style={styles.centerTop}>
        <View style={styles.centerIcon}><Ionicons name="home" size={21} color={colors.primary} /></View>
        <View style={styles.centerCopy}>
          <Text style={styles.centerName}>{center.name}</Text>
          <View style={styles.statusRow}>
            <Text style={[styles.status, center.status === 'FULL' && styles.full, center.status === 'NEARLY FULL' && styles.nearlyFull, (center.status === 'CLOSED' || center.status === 'UNAVAILABLE') && styles.closed]}>{centerStatusLabel(center.status)}</Text>
          </View>
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.text.secondary} style={styles.chevron} />
      </View>
      <View style={styles.capacityBar}><View style={[styles.capacityFill, { width: `${fill * 100}%`, backgroundColor: center.status === 'FULL' ? colors.danger : center.status === 'NEARLY FULL' ? colors.warning : (center.status === 'CLOSED' || center.status === 'UNAVAILABLE') ? colors.neutral[400] : colors.primary }]} /></View>
      <View style={styles.capacityRow}>
        <Text style={styles.capacityText}><Text style={styles.capacityValue}>{center.occupied}</Text> / {center.capacity} <Text>occupied</Text></Text>
        <Text style={styles.capacityText}><Text style={styles.capacityValue}>{center.availableSpace ?? availableCenterSpace(center.capacity, center.occupied, center.status === 'CLOSED')}</Text> <Text>available</Text></Text>
      </View>
      </Pressable>
      {expanded ? <View style={styles.centerDetails}>
        {(center.status === 'UNAVAILABLE' || center.status === 'CLOSED') && center.deactivationReason ? <Text style={styles.centerAddress}>{center.deactivationReason}</Text> : null}
        <Text style={styles.householdsLabel}>Checked-in Households</Text>
        <Text style={styles.checkinMeta}>{households.length} checked-in households · {households.reduce((sum, household) => sum + household.members.length, 0)} members at this center</Text>
        {households.length ? <View style={styles.householdList}>
          {households.map(household => <HouseholdCard key={household.id} center={center} household={household} {...actions} />)}
        </View> : <Text style={styles.centerAddress}>No households currently checked in.</Text>}
      </View> : null}
    </View>
  );
}

function HouseholdCard({ center, household, busy, onCheckout, onHouseholdCheckout }: HouseholdActions
  & { center: EvacuationCenter; household: ActiveHousehold }) {
  const [expanded, setExpanded] = useState(false);
  const { roster } = household;
  return <View style={styles.activeHousehold}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(current => !current)}
      style={({ pressed }) => [styles.householdHeading, pressed && styles.pressed]}>
      <View style={styles.centerCopy}>
        <Text style={styles.activeHouseholdName} translate={false}>{household.name}</Text>
        <Text style={styles.householdReference}>
          {roster?.displayId || household.displayId || household.id}
          {roster?.barangayId ? ' · ' + reportBarangayLabel(roster.barangayId) : ''}
        </Text>
        {roster?.head ? <Text style={styles.checkinMeta}>Household head: {roster.head}</Text> : null}
      </View>
      <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
    </Pressable>
    <View style={styles.householdCounts}>
      <Text style={styles.householdCount}>{household.members.length} at this center</Text>
      {roster ? <Text style={styles.householdCount}>{roster.checkedInCount} checked in across all centers</Text> : null}
      {roster ? <Text style={styles.householdCount}>{roster.totalMembers} total members</Text> : null}
    </View>
    {onHouseholdCheckout ? <TextButton title="Check Out Household" accessibilityLabel={'Check out household ' + household.name}
      disabled={busy} onPress={() => onHouseholdCheckout(household)} style={styles.householdCheckoutButton} textStyle={styles.householdCheckoutText} /> : null}
    {expanded ? <View style={styles.memberList}>
      {roster?.members.map(member => {
        const active = household.members.find(current => current.id === member.id);
        return <MemberAttendanceRow key={member.id} member={member} disabled={busy} onCheckout={active ? () => onCheckout(active.recordId, active.id) : undefined} />;
      })}
      {household.members.filter(member => !roster?.members.some(item => item.id === member.id)).map(member => <MemberAttendanceRow key={member.id} disabled={busy}
        member={{ id: member.id, name: member.name, relationship: 'Household member', status: 'Checked In', centerId: center.id,
          centerName: center.name, checkedInAt: member.recordedAt, checkedOutAt: null,
          history: [{ recordId: member.recordId, centerId: center.id, centerName: center.name, checkedInAt: member.recordedAt, checkedOutAt: null, active: true }] }}
        onCheckout={() => onCheckout(member.recordId, member.id)} />)}
    </View> : null}
  </View>;
}

function HouseholdCheckoutDialog({ confirmation, busy, onCancel, onConfirm }: {
  confirmation: CheckoutConfirmation; busy: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  return <Modal visible transparent onRequestClose={() => { if (!busy) onCancel(); }}>
    <View style={styles.dialogOverlay}>
      <BaseCard style={styles.dialogCard}>
        <Text accessibilityRole="header" style={styles.dialogTitle}>Check Out Household</Text>
        <Text style={styles.activeHouseholdName} translate={false}>{confirmation.householdName}</Text>
        <Text style={styles.checkinMeta}>Review the members who will be checked out of these centers. Their attendance history is kept.</Text>
        <ScrollView style={styles.dialogList}>
          {confirmation.preview.members.map(member => <View key={member.memberId} style={styles.dialogMember}>
            <Text style={styles.checkinName} translate={false}>{member.name}</Text>
            <Text style={styles.checkinMeta} translate={false}>{member.centerName}</Text>
          </View>)}
        </ScrollView>
        <View style={styles.dialogActions}>
          <TextButton title="Cancel" disabled={busy} onPress={onCancel} />
          <PrimaryButton title="Check Out" isLoading={busy} onPress={onConfirm} style={styles.dialogConfirm} />
        </View>
      </BaseCard>
    </View>
  </Modal>;
}

function Empty({ text }: { text: string }) {
  return <BaseCard style={styles.empty}><Ionicons name="information-circle-outline" size={25} color={colors.text.secondary} /><Text style={styles.emptyText}>{text}</Text></BaseCard>;
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.lg },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { ...typography.styles.screenTitle, fontWeight: 'normal', color: colors.text.primary },
  subtitle: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.secondary, marginTop: 5, marginBottom: 16 },
  summaryRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  summaryCard: { flex: 1, minWidth: 0, minHeight: 116, padding: 12, borderWidth: 1, borderColor: colors.border.default },
  summaryIcon: { width: 32, height: 32, borderRadius: radius.md, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  summaryValue: { ...typography.styles.title, fontFamily: fontFamily.bold, fontWeight: 'normal', fontSize: 24, lineHeight: 32, color: colors.text.primary, marginTop: 8 },
  summaryLabel: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontWeight: 'normal', fontSize: 12, lineHeight: 18, color: colors.text.secondary, marginTop: 2 },
  sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary, marginTop: 22, marginBottom: 10 },
  list: { gap: 12 },
  centerCard: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.default, backgroundColor: colors.surface.default, padding: spacing.md },
  centerTop: { flexDirection: 'row', alignItems: 'center' },
  centerIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: '#EAF3FF', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  centerCopy: { flex: 1, minWidth: 0 },
  centerName: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontWeight: 'normal', fontSize: 15, lineHeight: 22, color: colors.text.primary },
  centerAddress: { ...typography.styles.body, fontSize: 13, lineHeight: 18, color: colors.text.secondary, marginTop: 2 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  status: { fontFamily: fontFamily.medium, fontSize: 10, lineHeight: 16, color: '#15803D', backgroundColor: '#DCFCE7', borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 3 },
  closed: { color: colors.text.secondary, backgroundColor: colors.neutral[100] },
  chevron: { marginLeft: 6 },
  centerDetails: { marginTop: spacing.md, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border.default },
  householdsLabel: { fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 20, color: colors.text.secondary, marginBottom: 8 },
  householdList: { gap: spacing.sm, marginTop: spacing.sm },
  activeHousehold: { padding: spacing.sm, gap: spacing.sm, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md, backgroundColor: colors.surface.default },
  householdHeading: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  activeHouseholdName: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: colors.text.primary },
  householdReference: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 18, color: colors.primary, marginTop: 2 },
  householdCounts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  householdCount: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 18, color: colors.text.secondary, backgroundColor: colors.background.muted,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm },
  householdCheckoutButton: { alignSelf: 'flex-start', minHeight: 44, backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  householdCheckoutText: { fontSize: 12, lineHeight: 18 },
  memberList: { marginTop: 2 },
  dialogOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.md, backgroundColor: 'rgba(15,23,42,0.55)' },
  dialogCard: { width: '100%', maxWidth: 400, maxHeight: '90%', gap: spacing.sm, flexShrink: 1 },
  dialogTitle: { ...typography.styles.title, color: colors.text.primary },
  dialogList: { flexGrow: 0, flexShrink: 1 },
  dialogMember: { paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border.default },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: spacing.sm },
  dialogConfirm: { minWidth: 110 },
  full: { color: '#B91C1C', backgroundColor: '#FEE2E2' },
  nearlyFull: { color: '#B45309', backgroundColor: '#FFF4E5' },
  capacityBar: { height: 6, borderRadius: radius.full, backgroundColor: colors.neutral[100], marginTop: 16, overflow: 'hidden' },
  capacityFill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.primary },
  capacityRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6, marginTop: 8 },
  capacityValue: { fontFamily: fontFamily.semibold, color: colors.text.primary },
  capacityText: { ...typography.styles.caption, fontSize: 12, lineHeight: 18, color: colors.text.secondary },
  checkinCard: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8, padding: 13 },
  checkinIcon: { width: 38, height: 38, borderRadius: radius.full, backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center', marginRight: 11 },
  checkinCopy: { flex: 1 },
  checkinName: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 14, color: colors.text.primary },
  checkinMeta: { ...typography.styles.caption, fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  attendanceStatus: { alignSelf: 'flex-start', fontFamily: fontFamily.medium, fontSize: 10, lineHeight: 16, color: '#15803D', backgroundColor: '#DCFCE7', borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 3, marginTop: 8 },
  attendanceStatusOut: { color: colors.text.secondary, backgroundColor: colors.neutral[100] },
  empty: { alignItems: 'center', paddingVertical: 24 },
  emptyText: { ...typography.styles.body, fontSize: 14, color: colors.text.secondary, marginTop: 8, textAlign: 'center' },
  pressed: { opacity: .76 },
});
