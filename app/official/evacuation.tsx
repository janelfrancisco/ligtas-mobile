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
import { checkoutAttendance, previewHouseholdCheckout, previewClearEvacuationCenter, clearEvacuationCenter, type CenterClearPreview } from '@/services/attendance';
import { displayedCenterOccupancy, centerOccupancyPercentage, centerStatusLabel } from '@/services/evacuationCenterMetrics';
import { SyncStatus } from '@/components/common/SyncStatus';
import { TextButton } from '@/components/buttons/TextButton';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { activeHouseholdsAtCenter, attendanceCheckoutHistory, householdAttendanceGroups, type ActiveHousehold } from '@/services/activeHouseholds';
import { normalizeCenterBarangay } from '@/services/checkinCenterDirectory';
import { reportBarangayLabel } from '@/services/reportPresentation';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type CheckoutConfirmation = {
  centerId: string;
  centerName: string;
  householdName: string;
  members: ActiveHousehold['members'];
};

function eligibleMembersAtCenter(household: ActiveHousehold, centerId: string) {
  return household.members.filter(member => {
    const row = household.roster?.members.find(item => item.id === member.id);
    return member.centerId === centerId && (!row || (row.status === 'Checked In' && row.centerId === centerId && !row.requiresReview));
  });
}

export default function OfficialEvacuation() {
  const { user } = useAuth();
  return <EvacuationMonitoring key={JSON.stringify([user?.id, user?.role, user?.barangayId])} />;
}

function EvacuationMonitoring() {
  const { user } = useAuth();
  const { checkins, recent, checkinsToday, loading: attendanceLoading, error: attendanceError, stale: attendanceStale, retry: retryAttendance } = useEvacuationCheckins();
  const { t } = useLanguage();
  const [centers, setCenters] = useState<EvacuationCenter[]>([]);
  const [centersReady, setCentersReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const checkoutBusy = useRef(false);
  const [clearPreview, setClearPreview] = useState<CenterClearPreview | null>(null);
  const [confirmation, setConfirmation] = useState<CheckoutConfirmation | null>(null);
  const [syncError, setSyncError] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const history = useMemo(() => attendanceCheckoutHistory(checkins), [checkins]);

  useEffect(() => watchAttendanceCenters(items => { setCenters(items); setCentersReady(true); setSyncError(''); }, () => { setCentersReady(true); setSyncError('Unable to refresh centers. Showing saved information.'); }), []);

  const runCheckout = async (operation: () => Promise<void>) => {
    if (checkoutBusy.current) return;
    checkoutBusy.current = true;
    setBusy(true);
    try { await operation(); }
    catch (error) { Alert.alert(t('Unable to check out'), t(error instanceof Error ? error.message : 'Please try again.')); }
    finally { checkoutBusy.current = false; setBusy(false); }
  };

  const checkoutSelected = async (centerId: string, members: ActiveHousehold['members']) => {
    if (checkoutBusy.current) return false;
    checkoutBusy.current = true;
    setBusy(true);
    try {
      const groups = new Map<string, string[]>();
      for (const member of members) {
        if (member.centerId !== centerId) throw new Error('Refresh attendance before checking out these members.');
        groups.set(member.recordId, [...(groups.get(member.recordId) ?? []), member.id]);
      }
      for (const [recordId, memberIds] of groups) await checkoutAttendance(recordId, centerId, memberIds);
      Alert.alert(t('Checkout complete'), t('Selected members have been checked out.'));
      return true;
    } catch (error) {
      Alert.alert(t('Unable to complete checkout'), t(error instanceof Error ? error.message : 'Refresh attendance and retry the remaining selected members.'));
      return false;
    } finally { checkoutBusy.current = false; setBusy(false); }
  };

  const checkout = (recordId: string, memberId: string) => Alert.alert(t('Check out this member?'), t('Only the selected member will be checked out. Their attendance history is kept.'), [
    { text: t('Cancel'), style: 'cancel' },
    { text: t('Check Out'), onPress: () => runCheckout(() =>
      checkoutAttendance(recordId, checkins.find(item => item.id === recordId)?.evacuationCenterId, [memberId])) },
  ]);

  const reviewHouseholdCheckout = (centerId: string, household: ActiveHousehold) => runCheckout(async () => {
    const preview = await previewHouseholdCheckout(centerId, household.id);
    const members = eligibleMembersAtCenter(household, centerId).filter(member =>
      preview.members.some(current => current.memberId === member.id && current.centerId === centerId));
    if (!members.length) {
      Alert.alert(t('No members are currently checked in.'));
      return;
    }
    setConfirmation({ centerId, centerName: centers.find(center => center.id === centerId)?.name ?? 'this center', householdName: household.name, members });
  });

  const confirmHouseholdCheckout = async (selection: CheckoutConfirmation) => {
    if (await checkoutSelected(selection.centerId, selection.members)) setConfirmation(null);
  };

  const reviewClearCenter = (centerId: string) => runCheckout(async () => {
    const preview = await previewClearEvacuationCenter(centerId);
    setClearPreview(preview);
  });
  const confirmClearCenter = () => runCheckout(async () => {
    if (!clearPreview) return;
    try {
      const result = await clearEvacuationCenter(clearPreview);
      setClearPreview(null);
      retryAttendance();
      Alert.alert(t('Evacuation center cleared'), t(result.checkedOutCount + ' members checked out.'));
    } catch (error) {
      if ([401, 403, 409].includes((error as { status?: number }).status ?? 0)) setClearPreview(null);
      throw error;
    }
  });

  const assignedBarangay = normalizeCenterBarangay(user?.barangayId);
  const totals = useMemo(() => {
    const capacity = centers.reduce((sum, center) => sum + (center.capacity ?? 0), 0);
    const readings = centers.map(displayedCenterOccupancy);
    const occupied = readings.reduce((sum, center) => sum + (center.occupied ?? 0), 0);
    const uncertain = readings.some(center => center.needsReview);
    return { capacity, occupied, uncertain };
  }, [centers]);

  return (
    <ScreenContainer bottomSafeArea={false} header={<BarangayOfficialHeader />} scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.muted}>
      <View style={styles.inner}>
        <Text style={styles.title}>Evacuation Monitoring</Text>
        <SyncStatus />
        {syncError ? <Text style={styles.checkinMeta}>{syncError}</Text> : null}

        <View style={styles.summaryRow}>
          <Summary label="Centers" value={centersReady && !syncError ? centers.length : 'Unavailable'} icon="home-outline" />
          <Summary label={totals.uncertain ? 'Confirmed check-ins' : 'Occupancy'} value={centersReady && !syncError ? totals.occupied : 'Unavailable'} icon="people-outline" />
          <Summary label="Today" value={attendanceLoading || (attendanceError && !checkins.length) ? 'Loading' : checkinsToday} icon="qr-code-outline" />
        </View>

        {attendanceLoading ? <Text style={styles.checkinMeta}>Loading household attendance...</Text> : null}
        {attendanceStale || attendanceError ? <View><Text style={styles.checkinMeta}>{attendanceError || 'Showing saved attendance. Reconnect to refresh.'}</Text><TextButton title="Refresh attendance" onPress={retryAttendance} /></View> : null}
        <Text style={styles.sectionTitle}>Evacuation Centers</Text>
        <View style={styles.list}>
          {centers.map(center => {
            const checkoutAllowed = user?.role === 'LGU_ADMIN' || (user?.role === 'BARANGAY_OFFICIAL' && !!assignedBarangay
              && assignedBarangay === normalizeCenterBarangay(center.barangay));
            return <CenterCard key={center.id} center={center} households={activeHouseholdsAtCenter(checkins, center.id)} busy={busy} attendancePending={attendanceLoading || (!!attendanceError && !checkins.length)}
              onClearCenter={checkoutAllowed ? () => reviewClearCenter(center.id) : undefined} onCheckout={checkout} onSelectedCheckout={checkoutAllowed ? checkoutSelected : undefined} onHouseholdCheckout={checkoutAllowed ? household => reviewHouseholdCheckout(center.id, household) : undefined} />;
          })}
          {!centers.length ? <Empty text={!centersReady ? 'Loading evacuation centers...' : syncError ? 'Evacuation centers are unavailable. Please reconnect and retry.' : 'No evacuation centers found.'} /> : null}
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
          {!recent.length ? <Empty text={attendanceLoading ? 'Loading recent check-ins...' : attendanceError ? 'Recent check-ins are unavailable. Refresh attendance to retry.' : 'No check-ins in the past 24 hours.'} /> : null}
        </View>
        <TextButton title={showHistory ? 'Hide check-out history' : 'Show check-out history'} onPress={() => setShowHistory(value => !value)} />
        {showHistory ? <View style={styles.list}>
          {history.map(stay => <BaseCard key={stay.recordId + ':' + stay.memberId}>
            <Text translate={false}>{stay.name} · {stay.household}</Text><Text translate={false}>{stay.center}</Text>
            <Text>Checked Out</Text>
            <Text>Check-in: {stay.checkedInAt === null ? 'Time not recorded' : new Date(stay.checkedInAt).toLocaleString()}</Text>
            <Text>Check-out: {stay.checkedOutAt === null ? 'Time not recorded' : new Date(stay.checkedOutAt).toLocaleString()}</Text>
          </BaseCard>)}
          {!history.length ? <Empty text={attendanceLoading ? 'Loading attendance history...' : attendanceError ? 'Attendance history is unavailable. Refresh attendance to retry.' : 'No check-out history recorded.'} /> : null}
        </View> : null}
      </View>
      {clearPreview ? <ClearCenterDialog preview={clearPreview} busy={busy} onCancel={() => setClearPreview(null)} onConfirm={confirmClearCenter} /> : null}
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
  attendancePending?: boolean;
  onClearCenter?: () => void;
  onCheckout: (recordId: string, memberId: string) => void;
  onSelectedCheckout?: (centerId: string, members: ActiveHousehold['members']) => Promise<boolean>;
  onHouseholdCheckout?: (household: ActiveHousehold) => void;
};

function CenterCard({ center, households, attendancePending = false, onClearCenter, ...actions }: HouseholdActions & { center: EvacuationCenter; households: ActiveHousehold[] }) {
  const [expanded, setExpanded] = useState(false);
  const occupancy = displayedCenterOccupancy(center);
  const fill = centerOccupancyPercentage(center.capacity, occupancy.occupied) / 100;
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
        <Text style={styles.capacityText}><Text style={styles.capacityValue}>{occupancy.occupied ?? 'Unknown'}</Text> / {center.capacity} <Text>{occupancy.needsReview ? 'confirmed' : 'occupied'}</Text></Text>
        <Text style={styles.capacityText}>{occupancy.available === null ? 'Availability needs review' : <><Text style={styles.capacityValue}>{occupancy.available}</Text> available</>}</Text>
      </View>
      </Pressable>
      {expanded ? <View style={styles.centerDetails}>
        {(center.status === 'UNAVAILABLE' || center.status === 'CLOSED') && center.deactivationReason ? <Text style={styles.centerAddress}>{center.deactivationReason}</Text> : null}
        <Text style={styles.householdsLabel}>Household Attendance</Text>
        <Text style={styles.checkinMeta}>{attendancePending ? 'Attendance unavailable' : households.length + ' households'} · {households.reduce((sum, household) => sum + household.members.length, 0)} members at this center</Text>
        {!attendancePending && households.length ? <View style={styles.householdList}>
          {households.map(household => <HouseholdCard key={household.id} center={center} household={household} {...actions} />)}
        </View> : <Text style={styles.centerAddress}>{attendancePending ? 'Loading or refreshing household attendance. Please wait or retry.' : 'No households currently checked in.'}</Text>}
        {onClearCenter ? <TextButton title="Clear Evacuation Center" disabled={actions.busy} onPress={onClearCenter}
          style={styles.clearCenterButton} textStyle={styles.clearCenterText} /> : null}
      </View> : null}
    </View>
  );
}

function HouseholdCard({ center, household, busy, onSelectedCheckout, onHouseholdCheckout }: HouseholdActions
  & { center: EvacuationCenter; household: ActiveHousehold }) {
  const [expanded, setExpanded] = useState(false);
  const { roster } = household;
  const groups = householdAttendanceGroups(household, center.id);
  const [showInactive, setShowInactive] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const eligible = eligibleMembersAtCenter(household, center.id);
  const selectedMembers = eligible.filter(member => selected.includes(member.recordId + ':' + member.id));
  const eligibilityKey = eligible.map(member => member.recordId + ':' + member.id).join('|');
  const [previousEligibility, setPreviousEligibility] = useState(eligibilityKey);
  if (previousEligibility !== eligibilityKey) {
    setPreviousEligibility(eligibilityKey);
    const allowed = new Set(eligibilityKey.split('|'));
    setSelected(current => current.filter(key => allowed.has(key)));
  }
  const toggle = (recordId: string, memberId: string) => {
    const key = recordId + ':' + memberId;
    setSelected(current => current.includes(key) ? current.filter(value => value !== key) : [...current, key]);
  };
  const confirmSelected = () => Alert.alert('Confirm Checkout',
    selectedMembers.length + ' member' + (selectedMembers.length === 1 ? '' : 's') + ' will be checked out of ' + center.name + '.\n\n' + selectedMembers.map(member => member.name).join('\n'), [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm Checkout', onPress: async () => {
        if (await onSelectedCheckout?.(center.id, selectedMembers)) setSelected([]);
      } },
    ]);
  return <View style={styles.activeHousehold}>
    <Pressable accessibilityRole="button" accessibilityLabel={(expanded ? 'Hide members of ' : 'View members of ') + household.name} accessibilityState={{ expanded }} onPress={() => setExpanded(current => !current)}
      style={({ pressed }) => [styles.householdHeading, pressed && styles.pressed]}>
      <View style={styles.centerCopy}>
        <Text style={styles.activeHouseholdName} translate={false}>{household.name}</Text>
        <Text style={styles.householdReference}>
          {roster?.displayId || household.displayId || household.id}
          {roster?.barangayId ? ' · ' + reportBarangayLabel(roster.barangayId) : ''}
        </Text>
        {roster?.head ? <Text style={styles.householdHead}>Household head: {roster.head}</Text> : null}
        {!expanded || !groups.other.length ? <View style={styles.compactAttendance}>
          {groups.other.length ? <>
            <Text style={styles.compactAttendanceText}>{groups.current.length} at this center{' \u00b7 '}{groups.other.length} at other centers</Text>
            <Text style={styles.compactAttendanceTotal}>{groups.totalEvacuated}/{groups.totalMembers} currently evacuated</Text>
          </> : <Text style={styles.compactAttendanceText}>{groups.current.length} members at this center{groups.totalEvacuated !== null ? ' \u00b7 ' + groups.totalEvacuated + '/' + groups.totalMembers + ' evacuated' : ''}</Text>}
        </View> : null}
      </View>
      <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
    </Pressable>
    {onHouseholdCheckout ? <TextButton title="Check Out Household at This Center" accessibilityLabel={'Check out all eligible members of ' + household.name + ' at this center'}
      disabled={busy || !eligible.length} onPress={() => onHouseholdCheckout(household)} style={styles.householdCheckoutButton} textStyle={styles.householdCheckoutText} /> : null}
    {expanded ? <View style={styles.memberList}>
    {groups.other.length > 0 ? <View style={styles.attendanceSummary}>
      <Text style={styles.attendanceHeading}>HOUSEHOLD ATTENDANCE</Text>
      <Text style={styles.checkinMeta}>At this center: <Text style={styles.attendanceNumber}>{groups.current.length}</Text> members</Text>
      <Text style={styles.checkinMeta}>At other centers: <Text style={styles.attendanceNumber}>{roster ? groups.other.length : 'Unavailable'}</Text>{roster ? ' members' : ''}</Text>
      <Text style={styles.checkinMeta}>Total evacuated: <Text style={styles.attendanceNumber}>{groups.totalEvacuated ?? 'Unavailable'}{groups.totalMembers !== null ? ' of ' + groups.totalMembers : ''}</Text>{roster ? ' members' : ''}</Text>
    </View> : null}

      <Text style={styles.memberSection}>At This Evacuation Center</Text>
      {!groups.current.length ? <Text style={styles.checkinMeta}>No household members are currently checked in at this center.</Text> : null}
      {onSelectedCheckout && eligible.length ? <Pressable accessibilityRole="checkbox" accessibilityLabel="Select All Checked-In Members"
        accessibilityState={{ checked: selectedMembers.length > 0 && selectedMembers.length < eligible.length ? 'mixed' : eligible.length > 0 && selectedMembers.length === eligible.length, disabled: busy || !eligible.length }}
        disabled={busy || !eligible.length} style={styles.selectAll} onPress={() => setSelected(selectedMembers.length === eligible.length ? [] : eligible.map(member => member.recordId + ':' + member.id))}>
        <Ionicons name={selectedMembers.length === eligible.length && eligible.length ? 'checkbox' : selectedMembers.length ? 'remove-circle' : 'square-outline'} size={23} color={colors.primary} /><Text style={styles.selectionText}>Select All Checked-In Members</Text>
      </Pressable> : null}
      {groups.current.map(member => {
        const active = household.members.find(current => current.id === member.id);
        return <MemberAttendanceRow key={member.id} member={member} disabled={busy} compact
          selectable={!!onSelectedCheckout && !!active && eligible.some(item => item.id === member.id)}
          selected={!!active && selected.includes(active.recordId + ':' + active.id)}
          onToggle={active ? () => toggle(active.recordId, active.id) : undefined} />;
      })}
      {onSelectedCheckout && selectedMembers.length ? <View style={styles.selectionActions}>
        <Text style={styles.selectionText}>{selectedMembers.length} member{selectedMembers.length === 1 ? '' : 's'} selected</Text>
        <View style={styles.selectionButtons}><TextButton title="Cancel" disabled={busy} onPress={() => setSelected([])} />
          <PrimaryButton title="Check Out Selected" isLoading={busy} onPress={confirmSelected} style={styles.selectedCheckout} />
        </View>
      </View> : null}
      <Text style={styles.memberSection}>At Other Evacuation Centers</Text>
      {groups.other.map(member => <MemberAttendanceRow key={member.id} member={member} compact informational />)}
      {!roster ? <Text style={styles.checkinMeta}>Other-center attendance is unavailable. Refresh attendance to try again.</Text> : !groups.other.length ? <Text style={styles.checkinMeta}>No household members are currently at other centers.</Text> : null}
      {groups.inactive.length ? <>
        <TextButton title={showInactive ? 'Hide Other Members and History' : 'Other Members and History'} onPress={() => setShowInactive(value => !value)} />
        {showInactive ? groups.inactive.map(member => <MemberAttendanceRow key={member.id} member={member} compact informational />) : null}
      </> : null}
    </View> : null}
  </View>;
}

function ClearCenterDialog({ preview, busy, onCancel, onConfirm }: {
  preview: CenterClearPreview; busy: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  return <Modal visible transparent animationType="fade" onRequestClose={() => { if (!busy) onCancel(); }}>
    <View style={styles.dialogOverlay}><BaseCard style={styles.dialogCard}>
      <Text accessibilityRole="header" style={styles.dialogTitle}>Clear Evacuation Center</Text>
      <Text translate={false} style={styles.activeHouseholdName}>{preview.centerName}</Text>
      <Text style={styles.checkinMeta}>{preview.householdCount} households affected</Text>
      <Text style={styles.checkinMeta}>{preview.memberCount} members will be checked out of this center.</Text>
      <Text style={styles.checkinMeta}>Attendance history will be kept.</Text>
      <View style={styles.dialogActions}>
        <TextButton title="Cancel" disabled={busy} onPress={onCancel} />
        <PrimaryButton title="Confirm Checkout" disabled={!preview.memberCount} isLoading={busy} onPress={onConfirm} style={styles.dialogConfirm} />
      </View>
    </BaseCard></View>
  </Modal>;
}

function HouseholdCheckoutDialog({ confirmation, busy, onCancel, onConfirm }: {
  confirmation: CheckoutConfirmation; busy: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  return <Modal visible transparent onRequestClose={() => { if (!busy) onCancel(); }}>
    <View style={styles.dialogOverlay}>
      <BaseCard style={styles.dialogCard}>
        <Text accessibilityRole="header" style={styles.dialogTitle}>Check Out Household at This Center</Text>
        <Text style={styles.activeHouseholdName} translate={false}>{confirmation.householdName}</Text>
        <Text style={styles.checkinMeta}>{confirmation.members.length} members will be checked out of {confirmation.centerName}.</Text>
        <ScrollView style={styles.dialogList}>
          {confirmation.members.map(member => <View key={member.recordId + ':' + member.id} style={styles.dialogMember}>
            <Text style={styles.checkinName} translate={false}>{member.name}</Text>
            <Text style={styles.checkinMeta} translate={false}>{confirmation.centerName}</Text>
          </View>)}
        </ScrollView>
        <View style={styles.dialogActions}>
          <TextButton title="Cancel" disabled={busy} onPress={onCancel} />
          <PrimaryButton title="Confirm Checkout" isLoading={busy} onPress={onConfirm} style={styles.dialogConfirm} />
        </View>
      </BaseCard>
    </View>
  </Modal>;
}

function Empty({ text }: { text: string }) {
  return <BaseCard style={styles.empty}><Ionicons name="information-circle-outline" size={25} color={colors.text.secondary} /><Text style={styles.emptyText}>{text}</Text></BaseCard>;
}

const styles = StyleSheet.create({
  clearCenterButton: { alignSelf: 'stretch', marginTop: 12, borderWidth: 1, borderColor: colors.border.default, backgroundColor: colors.background.default },
  clearCenterText: { color: colors.danger, fontSize: 13 },
  householdHead: { fontFamily: fontFamily.regular, fontSize: 11, lineHeight: 16, color: colors.text.secondary, marginTop: 2 },
  compactAttendance: { marginTop: 6, gap: 2 },
  compactAttendanceText: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 18, color: colors.text.secondary },
  compactAttendanceTotal: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 18, color: colors.primary },
  attendanceHeading: { fontFamily: fontFamily.semibold, fontSize: 11, lineHeight: 17, color: colors.primary, marginBottom: 4 },
  attendanceSummary: { padding: 10, gap: 2, borderRadius: radius.md, backgroundColor: colors.background.muted },
  attendanceNumber: { fontFamily: fontFamily.semibold, color: colors.primary },
  memberSection: { fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 20, color: colors.text.primary, marginTop: 12, marginBottom: 6 },
  selectAll: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 8 },
  selectionText: { flexShrink: 1, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 20, color: colors.primary },
  selectionActions: { padding: 12, gap: 8, borderRadius: radius.md, backgroundColor: '#EFF6FF', marginTop: 8 },
  selectionButtons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 8 },
  selectedCheckout: { minHeight: 44, flexShrink: 1 },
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
  activeHousehold: { padding: 10, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md, backgroundColor: colors.surface.default },
  householdHeading: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  activeHouseholdName: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: colors.text.primary },
  householdReference: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 18, color: colors.primary, marginTop: 2 },
  householdCheckoutButton: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 0, backgroundColor: 'transparent', borderColor: 'transparent' },
  householdCheckoutText: { fontSize: 12, lineHeight: 18, color: colors.text.secondary },
  memberList: { marginTop: 8 },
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
