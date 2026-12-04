import { Ionicons } from '@expo/vector-icons';
import { Camera, CameraView, scanFromURLAsync } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { randomUUID } from 'expo-crypto';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { LocalizedTextInput as TextInput } from '@/components/common/LocalizedTextInput';
import { SecondaryButton } from '@/components/buttons/SecondaryButton';
import { BaseCard } from '@/components/cards/BaseCard';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useScreenBottomSafeArea } from '@/components/layout/useScreenBottomSafeArea';
import { HouseholdAttendancePanel } from '@/components/household/HouseholdAttendancePanel';
import QRCode from 'react-native-qrcode-svg';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { createHousehold, watchHousehold, previewHouseholdMembership, requestHouseholdMembership, watchHouseholdRequests, decideHouseholdRequest, saveHouseholdWithMembers, type HouseholdPreview, type HouseholdMember, type HouseholdRequest, type HouseholdRecord } from '@/services/households';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAndroidBack } from '@/hooks/useAndroidBack';
import { shareHouseholdQr, downloadHouseholdQr } from '@/services/householdQrSharing';
import { reportBarangayLabel } from '@/services/reportPresentation';
import { householdQr, parseHouseholdQr } from '@/services/validation';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type Member = { id: string; name: string; relationship: string };
type Household = HouseholdRecord;
type ViewState = 'landing' | 'join' | 'create' | 'dashboard';

export function HouseholdScreen() {
  const { user } = useAuth();
  return <HouseholdScreenContent key={`${user?.id ?? ''}:${user?.householdId ?? ''}`} />;
}

function HouseholdScreenContent() {
  const bottomSafeArea = useScreenBottomSafeArea();
  const { user } = useAuth();
  const [error, setError] = useState('');
  const [view, setView] = useState<ViewState>('landing');
  const [household, setHousehold] = useState<Household | null>(null);
  const [pendingRequest, setPendingRequest] = useState(false);
  const showDashboard = (nextHousehold: Household) => { setHousehold(nextHousehold); setView('dashboard'); };
  useAndroidBack(() => {
    if (view !== 'join' && view !== 'create') return false;
    setView('landing'); return true;
  });

  useEffect(() => {
    if (!user?.householdId) return;
    return watchHousehold(user.householdId, (record) => {
      setHousehold(record); setView(record ? 'dashboard' : 'landing');
    }, setError);
  }, [user?.householdId]);

  return (
    <ScreenContainer bottomSafeArea={bottomSafeArea} header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor="#F8FAFC">
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!user?.householdId ? <MembershipRequests key={user?.id ?? 'guest'} onPendingChange={setPendingRequest} /> : null}
      {view === 'landing' ? <Landing pending={pendingRequest} onCreate={() => setView('create')} onJoin={() => setView('join')} /> : null}
      {view === 'join' ? <JoinHousehold onBack={() => setView('landing')} /> : null}
      {view === 'create' ? <CreateHousehold onBack={() => setView('landing')} onCreate={showDashboard} /> : null}
      {view === 'dashboard' && household ? <HouseholdDashboard household={household} /> : null}
    </ScreenContainer>
  );
}

function Landing({ onCreate, onJoin, pending }: { onCreate: () => void; onJoin: () => void; pending?: boolean }) {
  return <View style={styles.landing}><View style={styles.heroIcon}><Ionicons name="home-outline" size={62} color={colors.primary} /></View><Text style={styles.pageTitle}>Household</Text><Text style={styles.landingText}>To access evacuation check-in and household QR features, you must belong to a registered household.</Text><PrimaryButton title="Create Household" disabled={pending} onPress={onCreate} style={styles.primaryAction} textStyle={styles.actionText} /><SecondaryButton title="Join Household" disabled={pending} onPress={onJoin} style={styles.secondaryAction} textStyle={styles.secondaryActionText} /></View>;
}

function MembershipRequests({ householdId, onPendingChange, compact = false }: { householdId?: string; onPendingChange?: (pending: boolean) => void; compact?: boolean }) {
  const { user } = useAuth();
  const [requests, setRequests] = useState<HouseholdRequest[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!user?.id) return;
    return watchHouseholdRequests(householdId ?? null, requests => {
      setRequests(requests); onPendingChange?.(requests.some(request => request.status === 'Pending'));
    }, () => setError('Unable to load membership requests.'));
  }, [householdId, user?.id, onPendingChange]);
  const decide = async (request: HouseholdRequest, approve: boolean, identityConfirmed = false) => {
    if (busy) return;
    setBusy(request.id); setError('');
    try { await decideHouseholdRequest(request, approve, identityConfirmed); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to update request.'); }
    finally { setBusy(''); }
  };
  const visible = requests.filter(request => !householdId || request.status === 'Pending');
  if (householdId && !visible.length && !error) return null;
  return <View>
    {householdId && compact && visible.length ? <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={styles.requestShortcut}>
      <Ionicons name="people-outline" size={20} color={colors.primary} /><Text style={styles.requestShortcutText}>{'Membership Requests (' + visible.length + ')'}</Text><Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
    </Pressable> : householdId && !compact ? <Text style={styles.sectionTitle}>Pending Membership Requests</Text> : null}
    {(!compact || expanded) ? visible.map((request) =>
    <BaseCard key={request.id} style={styles.formCard}>
      <Text style={styles.label}>{householdId ? request.name : 'Household membership request'}</Text>
      <Text style={styles.memberRelationship}>{request.memberId ? 'Existing household member' : 'New household member'}</Text>
      {request.selectedMemberName ? <Text style={styles.memberName}>{request.selectedMemberName}</Text> : null}
      <Text style={styles.memberRelationship}>{request.relationship}</Text>
      <Text style={styles.accountStatus}>{request.status === 'Pending' ? 'Pending Approval' : request.status === 'Approved' ? 'Registered' : 'Rejected'}</Text>
      {request.decisionReason ? <Text style={styles.helper}>{request.decisionReason}</Text> : null}
      {householdId && request.status === 'Pending' ? <View style={{ flexDirection: 'row', gap: 12 }}>
        <PrimaryButton title="Approve" disabled={!!busy} onPress={() => {
          if (!request.memberId && request.requestType !== 'link_existing') { void decide(request, true); return; }
          Alert.alert('Confirm Resident Identity', 'Requesting account: ' + request.name + '\nSelected member: ' + (request.selectedMemberName ?? 'Existing member') + '\nRelationship: ' + request.relationship + '\n\nConfirm that this account belongs to the selected person. A matching name alone is not proof of identity.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Confirm Identity and Approve', onPress: () => void decide(request, true, true) },
          ]);
        }} />
        <SecondaryButton textStyle={styles.secondaryActionText} style={styles.secondaryActionBase} title="Reject" disabled={!!busy} onPress={() => decide(request, false)} />
      </View> : null}
    </BaseCard>) : null}
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </View>;
}
function JoinHousehold({ onBack }: { onBack: () => void }) {
  const { user } = useAuth();
  const [householdId, setHouseholdId] = useState('');
  const [preview, setPreview] = useState<HouseholdPreview | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notListed, setNotListed] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sent, setSent] = useState(false);
  const [relationship, setRelationship] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [scanner, setScanner] = useState(false);
  const running = useRef(false);
  const selected = preview?.members.find(member => member.id === selectedId && !member.linked);
  const back = () => {
    if (running.current) return;
    if (sent) { onBack(); return; }
    if (confirming) { setConfirming(false); return; }
    if (preview) { setPreview(null); setSelectedId(null); setNotListed(false); setError(''); return; }
    onBack();
  };
  useAndroidBack(() => {
    if (!preview && !confirming && !sent && !running.current) return false;
    back(); return true;
  });
  const lookup = async (reference = householdId) => {
    if (running.current) return;
    Keyboard.dismiss(); running.current = true; setBusy(true); setError('');
    try {
      setPreview(await previewHouseholdMembership(reference));
      setSelectedId(null); setNotListed(false); setConfirming(false);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to find household.'); }
    finally { running.current = false; setBusy(false); }
  };
  const request = async () => {
    if (running.current || !preview || (!notListed && !selected)) return;
    if (notListed && (!relationship.trim() || relationship.trim().length > 120)) {
      setError('Enter your relationship to the household head (up to 120 characters).'); return;
    }
    running.current = true; setBusy(true); setError('');
    try {
      await requestHouseholdMembership(preview.id, notListed
        ? { relationship: relationship.trim() }
        : { memberId: selected!.id });
      setSent(true);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to send request.'); }
    finally { running.current = false; setBusy(false); }
  };
  return <View>
    <BackButton onPress={back} />
    <View style={styles.joinHeading}><View style={styles.editModalIcon}><Ionicons name="people-outline" size={22} color={colors.primary} /></View><View style={styles.memberCopy}><Text style={styles.joinTitle}>Join Household</Text><Text style={styles.memberRelationship}>Find your household and request approval.</Text></View></View>
    {sent ? <BaseCard style={styles.formCard}>
      <Text style={styles.sectionTitle}>Pending Approval</Text>
      <Text style={styles.helper}>Your request has been sent to the household head for approval.</Text>
      <PrimaryButton title="Done" onPress={onBack} style={styles.bottomAction} />
    </BaseCard> : !preview ? <BaseCard style={styles.formCard}>
      <FormField label="Household ID or Reference" value={householdId} setValue={setHouseholdId} placeholder="HH-00001 or scan QR" editable={!busy} />
      <SecondaryButton textStyle={styles.secondaryActionText} style={styles.secondaryActionBase} title="Scan Household QR" disabled={busy} onPress={() => { Keyboard.dismiss(); setScanner(true); }} />
      <PrimaryButton title={busy ? 'Finding household...' : 'Find Household'} disabled={busy || !householdId.trim()} onPress={() => void lookup()} style={styles.bottomAction} />
    </BaseCard> : <BaseCard style={styles.formCard}>
      <View style={styles.joinSummary}><Ionicons name="home-outline" size={24} color={colors.primary} /><View style={styles.memberCopy}><Text style={styles.householdName}>{preview.name}</Text><Text style={styles.memberRelationship}>Head of Household: {preview.head}</Text></View></View>
      {confirming ? <View style={styles.addMemberForm}>
        <Text style={styles.label}>Confirm Join Request</Text>
        {selected ? <><Text style={styles.memberName}>{selected.name}</Text><Text style={styles.memberRelationship}>{selected.relationship}</Text></> : <><Text style={styles.memberName}>{user?.name}</Text><Text style={styles.memberRelationship}>{relationship.trim()}</Text></>}
        <Text style={styles.helper}>The household head must confirm your identity and approve your request before you join.</Text>
        <PrimaryButton title={busy ? 'Sending...' : 'Request to Join'} disabled={busy} onPress={() => void request()} style={styles.bottomAction} />
      </View> : <>
        <Text style={styles.sectionTitle}>Select Your Name</Text>
        {preview.members.map(member => <Pressable key={member.id} accessibilityRole="radio"
          accessibilityState={{ checked: selectedId === member.id, disabled: member.linked || busy }}
          disabled={member.linked || busy}
          onPress={() => { setSelectedId(member.id); setNotListed(false); setError(''); }}
          style={[styles.memberChoice, selectedId === member.id && styles.memberChoiceSelected, member.linked && styles.memberChoiceDisabled]}>
          <Ionicons name={selectedId === member.id ? 'radio-button-on' : 'radio-button-off'} size={20} color={member.linked ? colors.text.disabled : colors.primary} />
          <View style={styles.memberCopy}><Text style={styles.memberName}>{member.name}</Text><Text style={styles.memberRelationship}>{member.relationship}</Text>
            <Text style={styles.accountStatus}>{member.linked ? 'Already Registered' : 'Manually Listed'}</Text></View>
        </Pressable>)}
        <SecondaryButton textStyle={styles.secondaryActionText} title="I'm Not Listed" disabled={busy} onPress={() => { setNotListed(true); setSelectedId(null); setError(''); }} style={styles.closeButton} />
        {notListed ? <View style={styles.addMemberForm}><Text style={styles.label}>Add New Member</Text><FormField label="Relationship to Head" value={relationship} setValue={setRelationship} placeholder="e.g. Daughter" editable={!busy} /></View> : null}
        <PrimaryButton title="Continue" disabled={busy || (!selected && !(notListed && relationship.trim()))} onPress={() => { Keyboard.dismiss(); setError(''); setConfirming(true); }} style={styles.bottomAction} />
      </>}
    </BaseCard>}
    {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
    {scanner ? <HouseholdScanner onClose={() => setScanner(false)} onScan={reference => {
      setHouseholdId(reference); setScanner(false); void lookup(reference);
    }} /> : null}
  </View>;
}

function HouseholdScanner({ onClose, onScan }: { onClose: () => void; onScan: (reference: string) => void }) {
  const [cameraReady, setCameraReady] = useState(false);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');
  const finished = useRef(false);
  const importing = useRef(false);

  useEffect(() => {
    let mounted = true;
    void Camera.requestCameraPermissionsAsync().then(({ granted }) => {
      if (!mounted) return;
      if (granted) setCameraReady(true);
      else setError('Allow camera access in Settings, choose a QR image, or enter the reference manually.');
    }).catch(() => { if (mounted) setError('Unable to open the camera.'); });
    return () => { mounted = false; };
  }, []);

  const accept = (value: string) => {
    if (finished.current) return;
    try {
      const reference = parseHouseholdQr(value);
      finished.current = true;
      onScan(reference);
    } catch {
      setError('This is not a LigTAS household QR.');
    }
  };

  const chooseImage = async () => {
    if (importing.current || finished.current) return;
    importing.current = true;
    setPicking(true);
    try {
      const image = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'] });
      if (image.canceled || finished.current) return;
      const codes = await scanFromURLAsync(image.assets[0].uri, ['qr']);
      if (finished.current) return;
      if (codes.length === 1) accept(codes[0].data);
      else setError('Choose an image with one clear household QR code.');
    } catch {
      if (!finished.current) setError('Unable to read the QR image.');
    } finally {
      importing.current = false;
      if (!finished.current) setPicking(false);
    }
  };

  const close = () => { finished.current = true; onClose(); };
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={scannerStyles.screen}>
        <Text style={styles.pageTitle}>Scan Household QR</Text>
        <View style={scannerStyles.preview}>
          {cameraReady && !picking ? <CameraView style={StyleSheet.absoluteFill} facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => { if (!importing.current) accept(data); }}
            onMountError={() => { setCameraReady(false); setError('Unable to open the camera.'); }} /> : null}
        </View>
        {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
        <PrimaryButton title="Choose QR Image" disabled={picking} onPress={chooseImage} />
        <SecondaryButton title="Cancel" onPress={close} style={styles.secondaryActionBase} textStyle={styles.secondaryActionText} />
      </SafeAreaView>
    </Modal>
  );
}

const scannerStyles = StyleSheet.create({
  cancel: { backgroundColor: colors.danger, borderColor: colors.danger },
  screen: { flex: 1, backgroundColor: '#F8FAFC', padding: spacing.lg, gap: spacing.sm },
  preview: { flex: 1, overflow: 'hidden', borderRadius: radius.md, backgroundColor: '#17263A' },
});

function CreateHousehold({ onBack, onCreate }: { onBack: () => void; onCreate: (household: Household) => void }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(''); const [street, setStreet] = useState(''); const barangay = user?.barangayId ? reportBarangayLabel(user.barangayId) : ''; const [contact, setContact] = useState(user?.phone ?? ''); const [head] = useState(user?.name ?? '');
  const [memberName, setMemberName] = useState(''); const [relationship, setRelationship] = useState(''); const [members, setMembers] = useState<Member[]>([]); const [error, setError] = useState('');
  const addMember = () => { if (!memberName.trim() || !relationship.trim()) return; setMembers((current) => [...current, { id: randomUUID(), name: memberName.trim(), relationship: relationship.trim() }]); setMemberName(''); setRelationship(''); };
  const create = async () => {
    if (busy) return;
    if (!name.trim() || !street.trim() || !barangay.trim() || !contact.trim() || !head.trim()) { setError('Complete all Household Info fields before creating your household.'); return; }
    setBusy(true);
    const headMember: Member = { id: 'head', name: head.trim(), relationship: 'Head of Household' };
    try {
      const household = await createHousehold({ name: name.trim(), street: street.trim(), barangay: barangay.trim(), contact: contact.trim(), head: head.trim(), members: [headMember, ...members] });
      onCreate(household);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create household.');
    } finally { setBusy(false); }
  };
  return <View><BackButton onPress={onBack} /><Text style={styles.pageTitle}>Create Household</Text><Text style={styles.pageSubtitle}>Register your household details for evacuation check-in.</Text><Text style={styles.sectionTitle}>Household Info</Text><BaseCard style={styles.formCard}>{[{ label: 'Household Name', value: name, setValue: setName, placeholder: 'e.g. Dela Cruz Household' }, { label: 'House No. / Street', value: street, setValue: setStreet, placeholder: 'e.g. 24 Rizal Street' }, { label: 'Barangay', value: barangay, editable: false, placeholder: 'e.g. Borol 1st' }, { label: 'Contact Number', value: contact, setValue: setContact, placeholder: 'e.g. 0917 123 4567', keyboardType: 'phone-pad' as const }, { label: 'Head of Household', value: head, editable: false, placeholder: 'Full name' }].map((field) => <FormField key={field.label} {...field} />)}</BaseCard><Text style={styles.sectionTitle}>Household Members</Text><BaseCard style={styles.formCard}>{members.length ? members.map((member) => <MemberRow key={member.id} member={member} onRemove={() => setMembers((current) => current.filter((item) => item.id !== member.id))} />) : <Text style={styles.emptyMembers}>Add the people who live in this household.</Text>}<View style={styles.addMemberForm}><TextInput value={memberName} onChangeText={setMemberName} placeholder="Member name" placeholderTextColor={colors.text.disabled} style={styles.input} /><TextInput value={relationship} onChangeText={setRelationship} placeholder="Relationship" placeholderTextColor={colors.text.disabled} style={styles.input} /><Pressable style={styles.addMemberButton} onPress={addMember}><Ionicons name="add" size={19} color={colors.primary} /><Text style={styles.addMemberText}>Add Member</Text></Pressable></View></BaseCard>{error ? <Text style={styles.error}>{error}</Text> : null}<PrimaryButton title={busy ? "Creating..." : "Create Household"} disabled={busy} onPress={create} style={styles.bottomAction} textStyle={styles.actionText} /></View>;
}

function HouseholdDashboard({ household }: { household: Household }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { width } = useWindowDimensions();
  const [qrVisible, setQrVisible] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const sharingRef = useRef(false);
  const qr = useRef<Svg | null>(null);
  const isHead = household.createdBy === user?.id;
  const [editVisible, setEditVisible] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [informationVisible, setInformationVisible] = useState(false);
  const [menuMemberId, setMenuMemberId] = useState<string | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const removing = useRef(false);
  const removeMember = (member: HouseholdMember) => {
    if (!isHead || memberIsLinked(member, household.createdBy, household.memberUids) || removing.current) return;
    setMenuMemberId(null);
    Alert.alert('Remove Member?', 'Remove ' + member.name + ' from this household? Their previous evacuation attendance will be kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove Member', style: 'destructive', onPress: async () => {
        if (removing.current) return;
        removing.current = true; setRemovingMemberId(member.id);
        try {
          await saveHouseholdWithMembers(household, { name: household.name, street: household.street, contact: household.contact, members: household.members.filter(item => item.id !== member.id) });
        } catch (error) {
          Alert.alert('Unable to remove member', error instanceof Error ? error.message : 'Please try again.');
        } finally { removing.current = false; setRemovingMemberId(null); }
      } },
    ]);
  };
  const shareHousehold = async () => {
    if (sharingRef.current) return;
    sharingRef.current = true;
    setSharing(true);
    try {
      await shareHouseholdQr(qr.current, household.displayId ?? household.id, t('Share Household QR'));
    } catch (error) {
      Alert.alert(t('Sharing unavailable'), t(error instanceof Error ? error.message : 'Unable to share the household QR image.'));
    } finally {
      sharingRef.current = false;
      setSharing(false);
    }
  };

  const downloadHousehold = async () => {
    if (sharingRef.current) return;
    sharingRef.current = true; setDownloading(true);
    try {
      const saved = await downloadHouseholdQr(qr.current, household.displayId ?? household.id);
      if (!saved) return;
      Alert.alert(t('QR downloaded'), t(Platform.OS === 'web' ? 'Your household QR image has been downloaded.' : 'Your household QR image has been saved to your gallery.'));
    } catch (error) {
      Alert.alert(t('Download unavailable'), t(error instanceof Error ? error.message : 'Unable to save the household QR image.'));
    } finally { sharingRef.current = false; setDownloading(false); }
  };

  return <View>
    <Text style={styles.pageTitle}>Household</Text>
    <BaseCard style={styles.overviewCard}>
      <View style={styles.overviewMain}>
        <View style={styles.overviewIcon}><Ionicons name="home-outline" size={24} color={colors.primary} /></View>
        <View style={styles.overviewCopy}>
          <Text style={styles.householdName}>{household.name}</Text>
          <Text style={styles.householdId}>Household ID: {household.displayId ?? household.id}</Text>
          <Text style={styles.memberCount}>{household.members.length} household member{household.members.length === 1 ? '' : 's'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Show household QR" onPress={() => setQrVisible(true)} style={styles.overviewQrShortcut}>
            <Ionicons name="qr-code-outline" size={15} color={colors.primary} /><Text style={styles.overviewQrText}>Show QR</Text>
          </Pressable>
        </View>
        {isHead ? <Pressable accessibilityRole="button" accessibilityLabel="Edit Household" disabled={!!removingMemberId} onPress={() => { setEditingMemberId(null); setEditVisible(true); }} style={styles.overviewEdit}>
          <Ionicons name="pencil-outline" size={20} color={colors.primary} />
        </Pressable> : null}
      </View>
    </BaseCard>
    {isHead ? <MembershipRequests householdId={household.id} compact /> : null}
    <HouseholdAttendancePanel key={(user?.id ?? '') + ':' + household.id + ':' + JSON.stringify(household.members)} householdId={household.id} />
    <Text style={styles.dashboardSectionTitle}>Household Members</Text>
    <BaseCard style={styles.compactMembersCard}>
      {household.members.map(member => <View key={member.id} style={styles.dashboardMemberItem}>
        <MemberRow member={member} createdBy={household.createdBy} memberUids={household.memberUids} compact
          onManage={isHead && !memberIsLinked(member, household.createdBy, household.memberUids) ? () => setMenuMemberId(current => current === member.id ? null : member.id) : undefined}
          menuExpanded={menuMemberId === member.id} disabled={!!removingMemberId} />
        {isHead && !memberIsLinked(member, household.createdBy, household.memberUids) && menuMemberId === member.id ? <View style={styles.memberMenu}>
          <Pressable accessibilityRole="button" disabled={!!removingMemberId} style={styles.memberMenuItem} onPress={() => { setMenuMemberId(null); setEditingMemberId(member.id); setEditVisible(true); }}>
            <Text style={styles.memberMenuText}>Edit Member</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={!!removingMemberId} style={styles.memberMenuItem} onPress={() => removeMember(member)}>
            <Text style={[styles.memberMenuText, { color: colors.danger }]}>Remove Member</Text>
          </Pressable>
        </View> : null}
      </View>)}
    </BaseCard>
    {isHead ? <SecondaryButton title="Add Household Member" disabled={!!removingMemberId} onPress={() => setAddingMember(true)} leftIcon={<Ionicons name="add" size={19} color={colors.primary} />} style={styles.dashboardAddButton} textStyle={styles.editAddMemberText} /> : null}
    <Text style={styles.dashboardSectionTitle}>Household QR Code</Text>
    <BaseCard style={styles.compactQrCard}>
      <View style={styles.overviewIcon}><Ionicons name="qr-code-outline" size={26} color={colors.primary} /></View>
      <SecondaryButton title="Show QR Code" onPress={() => setQrVisible(true)} style={styles.showQrButton} textStyle={styles.editAddMemberText} />
    </BaseCard>
    <BaseCard style={styles.expandableInfoCard}>
      <Pressable accessibilityRole="button" accessibilityLabel="Household Information" accessibilityState={{ expanded: informationVisible }} onPress={() => setInformationVisible(value => !value)} style={styles.informationToggle}>
        <Text style={styles.editSectionTitle}>Household Information</Text><Ionicons name={informationVisible ? 'chevron-up' : 'chevron-down'} size={20} color={colors.text.secondary} />
      </Pressable>
      {informationVisible ? <View>
        <InfoRow icon="location-outline" label="Address" value={household.street + ', ' + household.barangay} />
        <InfoRow icon="call-outline" label="Contact Number" value={household.contact} />
        <InfoRow icon="person-outline" label="Head of Household" value={household.head} />
      </View> : null}
    </BaseCard>
    {qrVisible ? <Modal transparent visible animationType="fade" onRequestClose={() => setQrVisible(false)}>
      <Pressable style={styles.modalOverlay} onPress={() => setQrVisible(false)}>
        <Pressable style={styles.dashboardQrModal} onPress={() => {}}>
          <ScrollView contentContainerStyle={styles.dashboardQrModalContent}>
            <Text style={styles.modalTitle}>{household.name}</Text>
            <Text style={styles.qrReference}>Household ID: {household.displayId ?? household.id}</Text>
            <HouseholdQr value={householdQr(household.id)} size={Math.min(256, Math.max(132, width - 112))} reference={household.displayId ?? household.id} imageRef={qr} />
            <PrimaryButton title={downloading ? "Downloading..." : "Download QR"} disabled={sharing || downloading} onPress={() => void downloadHousehold()} style={styles.closeButton} />
            <SecondaryButton title="Share Household QR" disabled={sharing || downloading} onPress={() => void shareHousehold()} style={styles.qrCloseButton} textStyle={styles.editAddMemberText} />
            <SecondaryButton title="Close" onPress={() => setQrVisible(false)} style={styles.qrCloseButton} textStyle={styles.editAddMemberText} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal> : null}
    {isHead && editVisible ? <EditHouseholdModal household={household} initialEditingMemberId={editingMemberId} onClose={() => setEditVisible(false)} /> : null}
    {isHead && addingMember ? <EditHouseholdModal household={household} addOnly onClose={() => setAddingMember(false)} /> : null}
  </View>;
}

function EditHouseholdModal({ household, onClose, addOnly = false, initialEditingMemberId = null }: { household: Household; onClose: () => void; addOnly?: boolean; initialEditingMemberId?: string | null }) {
  const [original] = useState(household);
  const [name, setName] = useState(household.name);
  const [street, setStreet] = useState(household.street);
  const [contact, setContact] = useState(household.contact);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [members, setMembers] = useState<HouseholdMember[]>(household.members.map(member => ({ ...member })));
  const [memberName, setMemberName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [menuMemberId, setMenuMemberId] = useState<string | null>(null);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(initialEditingMemberId);
  const [adding, setAdding] = useState(false);
  const saving = useRef(false);
  const updateMember = (id: string, field: 'name' | 'relationship', value: string) => {
    if (busy || members.some(member => member.id === id && memberIsLinked(member, household.createdBy, household.memberUids))) return;
    setMembers(current => current.map(member => member.id === id ? { ...member, [field]: value } : member));
  };
  const save = async () => {
    if (saving.current) return;
    if (addOnly && (!memberName.trim() || !relationship.trim())) {
      setError('Enter the member name and relationship.'); return;
    }
    const nextMembers = addOnly ? [...members, { id: randomUUID(), name: memberName.trim(), relationship: relationship.trim() }] : members;
    if (new Set(nextMembers.map(member => member.id)).size !== nextMembers.length
      || nextMembers.some(member => !member.name?.trim() || (!memberIsLinked(member, household.createdBy, household.memberUids) && !member.relationship?.trim()))) {
      setError('Complete each member name and relationship.'); return;
    }
    saving.current = true;
    setBusy(true); setError('');
    try {
      await saveHouseholdWithMembers(original, { name, street, contact, members: nextMembers });
      onClose();
      Alert.alert('Household updated', 'The saved household details have been refreshed.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save household details.');
    } finally { saving.current = false; setBusy(false); }
  };
  return <Modal transparent visible animationType="fade" onRequestClose={() => { if (!busy) onClose(); }}>
    <KeyboardAvoidingView style={styles.editModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.editModal}>
      <View style={styles.editModalHeader}>
        <View style={styles.editModalHeading}>
          <View style={styles.editModalIcon}><Ionicons name="home-outline" size={21} color={colors.primary} /></View>
          <Text style={styles.editModalTitle}>{addOnly ? 'Add Household Member' : 'Edit Household'}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close household form" disabled={busy} onPress={onClose} style={styles.memberMenuButton}>
          <Ionicons name="close" size={22} color={colors.text.secondary} />
        </Pressable>
      </View>
      <ScrollView style={styles.editModalScroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.editModalBody}>

        {!addOnly ? <>
        <View style={styles.editInfoCard}>
        <FormField label="Household Name" value={name} setValue={setName} placeholder="Household name" editable={!busy} />
        <FormField label="House No. / Street" value={street} setValue={setStreet} placeholder="Street address" editable={!busy} />
        <FormField label="Contact Number" value={contact} setValue={setContact} placeholder="09XX XXX XXXX" keyboardType="phone-pad" editable={!busy} />
        </View>
        <View style={styles.editMembersHeading}><Text style={styles.editSectionTitle}>Household Members</Text><Text style={styles.editMemberCount}>{members.length}</Text></View>
        {members.map(member => {
          const registered = memberIsLinked(member, household.createdBy, household.memberUids);
          return <View key={member.id} style={styles.editMemberCard}>
            <View style={styles.editMemberRow}>
              <View style={styles.memberCopy}>
                <Text style={styles.memberName}>{member.name}</Text>
                <Text style={styles.memberRelationship}>{member.relationship || 'Not specified'}</Text>
                <View style={[styles.editStatusBadge, registered ? styles.editRegisteredBadge : styles.editManualBadge]}><Text style={[styles.editStatusText, { color: registered ? colors.primary : colors.text.secondary }]}>{registered ? 'Registered' : 'Manually Listed'}</Text></View>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={'Member options for ' + member.name}
                accessibilityState={{ expanded: menuMemberId === member.id, disabled: busy }} disabled={busy}
                onPress={() => setMenuMemberId(current => current === member.id ? null : member.id)} style={styles.memberMenuButton}>
                <Ionicons name="ellipsis-vertical" size={22} color={colors.text.primary} />
              </Pressable>
            </View>
            {menuMemberId === member.id ? <View style={styles.memberMenu}>
              <Pressable accessibilityRole="button" disabled={busy || registered} accessibilityState={{ disabled: busy || registered }}
                onPress={() => { if (registered || busy) return; setEditingMemberId(member.id); setAdding(false); setMenuMemberId(null); }} style={styles.memberMenuItem}>
                <Text style={[styles.memberMenuText, registered && styles.memberMenuDisabled]}>Edit Member</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={busy || registered} accessibilityState={{ disabled: busy || registered }}
                onPress={() => {
                  if (registered || busy) return;
                  setMenuMemberId(null);
                  Alert.alert('Remove Member?', 'Remove ' + member.name + ' from this household? Their previous evacuation attendance will be kept. Save Changes to apply this removal.', [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Remove Member', style: 'destructive', onPress: () => {
                      setMembers(current => current.filter(item => item.id !== member.id || memberIsLinked(item, household.createdBy, household.memberUids)));
                      setEditingMemberId(current => current === member.id ? null : current);
                    } },
                  ]);
                }} style={styles.memberMenuItem}>
                <Text style={[styles.memberMenuText, { color: colors.danger }, registered && styles.memberMenuDisabled]}>Remove Member</Text>
              </Pressable>
              {registered ? <Text style={styles.helper}>Registered members cannot be edited or removed here.</Text> : null}
            </View> : null}
            {editingMemberId === member.id && !registered ? <View style={styles.editMemberForm}>
              <FormField label="Member name" value={member.name} setValue={value => updateMember(member.id, 'name', value)} placeholder="Full name" editable={!busy} />
              <FormField label="Relationship to Head" value={member.relationship ?? ''} setValue={value => updateMember(member.id, 'relationship', value)} placeholder="Relationship" editable={!busy} />
              <SecondaryButton textStyle={styles.secondaryActionText} style={styles.secondaryActionBase} title="Done" disabled={busy} onPress={() => setEditingMemberId(null)} />
            </View> : null}
          </View>;
        })}
        <SecondaryButton title="Add Household Member" disabled={busy || members.length >= 100} onPress={() => { setAdding(true); setEditingMemberId(null); setMenuMemberId(null); }} style={styles.editAddMemberButton} textStyle={styles.editAddMemberText} leftIcon={<Ionicons name="add" size={19} color={colors.primary} />} />
        {adding ? <View style={styles.addMemberForm}>
          <FormField label="Member name" value={memberName} setValue={setMemberName} placeholder="Full name" editable={!busy} />
          <FormField label="Relationship to Head" value={relationship} setValue={setRelationship} placeholder="e.g. Daughter" editable={!busy} />
          <SecondaryButton textStyle={styles.secondaryActionText} style={styles.secondaryActionBase} title="Add Member" disabled={busy} onPress={() => {
            if (!memberName.trim() || !relationship.trim()) { setError('Enter the member name and relationship.'); return; }
            if (members.length >= 100) return;
            setMembers(current => [...current, { id: randomUUID(), name: memberName.trim(), relationship: relationship.trim() }]);
            setMemberName(''); setRelationship(''); setAdding(false); setError('');
          }} />
        </View> : null}
        </> : null}
        {addOnly ? <>
        <FormField label="Member name" value={memberName} setValue={setMemberName} placeholder="Full name" editable={!busy} />
        <FormField label="Relationship to Head" value={relationship} setValue={setRelationship} placeholder="e.g. Daughter" editable={!busy} />
        </> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
      <View style={styles.editModalFooter}>
        <SecondaryButton title="Cancel" disabled={busy} onPress={onClose} style={styles.editCancelButton} textStyle={styles.editCancelText} />
        <PrimaryButton title={busy ? 'Saving...' : addOnly ? 'Add Member' : 'Save Changes'} disabled={busy} onPress={() => void save()} style={styles.editSaveButton} textStyle={styles.editFooterText} />
      </View>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

function BackButton({ onPress }: { onPress: () => void }) { return <Pressable style={styles.backButton} onPress={onPress}><Ionicons name="arrow-back" size={21} color={colors.text.primary} /><Text style={styles.backText}>Back</Text></Pressable>; }
function FormField({ label, value, setValue, placeholder, keyboardType, editable = true }: { label: string; value: string; setValue?: (value: string) => void; placeholder: string; keyboardType?: 'phone-pad'; editable?: boolean }) { return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={setValue} placeholder={placeholder} placeholderTextColor={colors.text.disabled} keyboardType={keyboardType} editable={editable} style={styles.input} /></View>; }
function memberIsLinked(member: HouseholdMember, createdBy?: string, memberUids: string[] = []) {
  return Boolean(member.userId || memberUids.includes(member.id) || (createdBy && (member.id === 'head' || member.id === createdBy)));
}
function MemberRow({ member, onRemove, createdBy, memberUids, compact = false, onManage, menuExpanded, disabled }: { member: HouseholdMember; onRemove?: () => void; createdBy?: string; memberUids?: string[]; compact?: boolean; onManage?: () => void; menuExpanded?: boolean; disabled?: boolean }) {
  return <View style={compact ? styles.compactMemberRow : styles.memberRow}>
    <View style={styles.memberAvatar}><Ionicons name="person" size={17} color={colors.primary} /></View>
    <View style={styles.memberCopy}><Text style={styles.memberName}>{member.name}</Text><Text style={styles.memberRelationship}>{member.relationship}</Text>
      <Text style={compact ? styles.compactAccountStatus : styles.accountStatus}>{memberIsLinked(member, createdBy, memberUids) ? 'Registered' : 'Manually Listed'}</Text></View>
    {onManage ? <Pressable accessibilityRole="button" accessibilityLabel={'Member options for ' + member.name} accessibilityState={{ expanded: menuExpanded, disabled }} disabled={disabled} onPress={onManage} style={styles.memberMenuButton}><Ionicons name="ellipsis-vertical" size={20} color={colors.text.secondary} /></Pressable> : null}
    {onRemove ? <Pressable onPress={onRemove} hitSlop={8}><Ionicons name="close-circle-outline" size={21} color={colors.text.secondary} /></Pressable> : null}
  </View>;
}

function InfoRow({ icon, label, value }: { icon: 'location-outline' | 'call-outline' | 'person-outline'; label: string; value: string }) { return <View style={styles.infoRow}><Ionicons name={icon} size={19} color={colors.primary} /><View style={styles.infoCopy}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View></View>; }
function HouseholdQr({ size, value, reference, imageRef }: {
  size: number; value: string; reference?: string; imageRef?: RefObject<Svg | null>;
}) {
  const { t } = useLanguage();
  const width = Math.max(size, 180);
  return <Svg ref={imageRef} width={width} height={size + 34} viewBox={`0 0 ${width} ${size + 34}`}>
    <Rect width={width} height={size + 34} fill="#FFFFFF" />
    <G transform={`translate(${(width - size) / 2}, 0)`}><QRCode value={value} size={size} quietZone={12} /></G>
    <SvgText x={width / 2} y={size + 28} textAnchor="middle" fontFamily={fontFamily.medium} fontSize={reference && reference.length > 16 ? 10 : 14} fill={colors.primary}>
      {reference ?? t('Reference is being assigned')}
    </SvgText>
  </Svg>;
}

const styles = StyleSheet.create({
  secondaryActionBase: { minHeight: 48, backgroundColor: colors.background.default, borderColor: '#BFDBFE' },
  joinHeading: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  joinTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 22, lineHeight: 30, color: colors.text.primary },
  joinSummary: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: '#EFF6FF', marginBottom: 4 },
  overviewCard: { padding: spacing.md, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.lg },
  overviewMain: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  overviewCopy: { flex: 1, minWidth: 0, gap: 2 },
  overviewIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF3FF' },
  overviewEdit: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  overviewQrShortcut: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 44,
    paddingHorizontal: 10, marginTop: spacing.xs, borderRadius: radius.md, backgroundColor: '#EFF6FF' },
  overviewQrText: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 18, color: colors.primary },
  dashboardSectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.primary, marginTop: 18, marginBottom: 10 },
  requestShortcut: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, marginTop: 12, marginBottom: 4, borderRadius: radius.md, backgroundColor: '#EAF3FF' },
  requestShortcutText: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 20, color: colors.primary, flex: 1 },
  compactMembersCard: { paddingHorizontal: 12, paddingVertical: 2, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.lg },
  dashboardMemberItem: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border.default },
  compactAccountStatus: { fontFamily: fontFamily.medium, fontSize: 10, lineHeight: 14, color: colors.primary, marginTop: 2 },
  compactMemberRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, minHeight: 64 },
  dashboardAddButton: { alignSelf: 'stretch', minHeight: 44, marginTop: 10, backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  compactQrCard: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  showQrButton: { flex: 1, minHeight: 44, backgroundColor: colors.background.default, borderColor: '#BFDBFE' },
  expandableInfoCard: { padding: 12, marginTop: 18 },
  informationToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 44 },
  dashboardQrModal: { width: '100%', maxWidth: 360, maxHeight: '90%', backgroundColor: colors.background.elevated, borderRadius: radius.lg, overflow: 'hidden' },
  dashboardQrModalContent: { padding: 20, alignItems: 'center' },
  qrReference: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 20, color: colors.primary, textAlign: 'center', marginBottom: 16 },
  qrCloseButton: { alignSelf: 'stretch', minHeight: 44, marginTop: 10, backgroundColor: colors.background.default, borderColor: '#BFDBFE' },
  editModalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 24 },
  editModalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border.default },
  editModalHeading: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  editModalIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center' },
  editModalTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 24, color: colors.text.primary, flexShrink: 1 },
  editModalScroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  editModalBody: { padding: 16, backgroundColor: colors.background.muted },
  editInfoCard: { padding: 14, paddingBottom: 2, backgroundColor: colors.background.default, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md },
  editMembersHeading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 22, marginBottom: 12 },
  editSectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.primary, flexShrink: 1 },
  editMemberCount: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 20, color: colors.primary, backgroundColor: '#EAF3FF', borderRadius: 10, minWidth: 24, paddingHorizontal: 7, textAlign: 'center' },
  editMemberCard: { borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md, backgroundColor: colors.background.default, padding: 12, marginBottom: 10 },
  editMemberRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  editStatusBadge: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, marginTop: 6 },
  editRegisteredBadge: { backgroundColor: '#EAF3FF' },
  editManualBadge: { backgroundColor: '#F1F5F9' },
  editStatusText: { fontFamily: fontFamily.medium, fontSize: 10, lineHeight: 15 },
  editMemberForm: { paddingTop: 14, marginTop: 12, borderTopWidth: 1, borderTopColor: colors.border.default, gap: 4 },
  editAddMemberButton: { alignSelf: 'stretch', minHeight: 46, marginTop: 4, backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  editAddMemberText: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 19, color: colors.primary },
  editModalFooter: { flexDirection: 'row', alignItems: 'stretch', gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: colors.border.default },
  editCancelButton: { flex: 1, minHeight: 48, paddingHorizontal: 8, backgroundColor: colors.background.default, borderColor: '#FECACA' },
  editCancelText: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: colors.danger },
  editSaveButton: { flex: 1.4, minHeight: 48, paddingHorizontal: 8 },
  editFooterText: { fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 20 },
  memberMenuButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  memberMenu: { alignSelf: 'flex-end', width: 190, maxWidth: '100%', marginTop: 8, padding: 6, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md, backgroundColor: colors.background.default },
  memberMenuItem: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  memberMenuText: { ...typography.styles.body, fontFamily: fontFamily.medium, color: colors.text.primary },
  memberMenuDisabled: { color: colors.text.disabled },
  accountStatus: { fontFamily: fontFamily.medium, fontSize: 11, lineHeight: 17, color: colors.primary, marginTop: 4, marginBottom: 6 },
  memberChoice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md, padding: 12, marginBottom: 8 },
  memberChoiceSelected: { borderColor: colors.primary, backgroundColor: '#EFF6FF' },
  memberChoiceDisabled: { backgroundColor: colors.neutral[100], opacity: 0.7 },
  content: { paddingHorizontal: 24, paddingTop: spacing.md, paddingBottom: spacing.xl, backgroundColor: '#F8FAFC' }, landing: { alignItems: 'center', paddingTop: 40 }, heroIcon: { width: 124, height: 124, borderRadius: 62, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }, pageTitle: { ...typography.styles.screenTitle, color: colors.text.primary, marginBottom: 7 }, landingText: { ...typography.styles.body, fontSize: 15, lineHeight: 22, color: colors.text.secondary, textAlign: 'center', maxWidth: 315 }, primaryAction: { alignSelf: 'stretch', minHeight: 52, marginTop: 26 }, secondaryAction: { alignSelf: 'stretch', minHeight: 52, marginTop: 12, borderColor: colors.primary, backgroundColor: colors.background.default }, actionText: { fontSize: 15, lineHeight: 21 }, secondaryActionText: { fontSize: 15, lineHeight: 21, color: colors.primary }, backButton: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginBottom: 18 }, backText: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 15, lineHeight: 21, color: colors.text.primary }, pageSubtitle: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.secondary, marginBottom: 20 }, sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary, marginTop: 20, marginBottom: 10 }, formCard: { padding: 16, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.lg, backgroundColor: colors.background.default }, label: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 18, color: colors.text.primary, marginBottom: 6 }, input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.primary, backgroundColor: colors.background.default }, inputError: { borderColor: colors.danger }, helper: { ...typography.styles.caption, fontSize: 13, lineHeight: 18, color: colors.text.secondary, marginTop: 8 }, error: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.danger, marginTop: 10 }, bottomAction: { minHeight: 52, marginTop: 22 }, field: { marginBottom: 13 }, emptyMembers: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary }, addMemberForm: { gap: 9, marginTop: 14 }, addMemberButton: { minHeight: 42, borderRadius: radius.md, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EAF3FF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }, addMemberText: { ...typography.styles.button, fontSize: 14, lineHeight: 20, color: colors.primary }, summaryCard: { flexDirection: 'row', alignItems: 'center', padding: 17 }, householdActions: { gap: 9, marginTop: 12 }, householdActionButton: { minHeight: 44, borderColor: '#BFDBFE', backgroundColor: colors.background.default }, editModal: { width: '100%', maxWidth: 420, maxHeight: '90%', flexShrink: 1, overflow: 'hidden', backgroundColor: colors.background.elevated, borderRadius: radius.lg }, summaryIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginRight: 13 }, summaryCopy: { flex: 1 }, householdName: { ...typography.styles.body, fontFamily: fontFamily.bold, fontSize: 18, lineHeight: 24, color: colors.text.primary }, householdId: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.primary, marginTop: 2 }, memberCount: { ...typography.styles.caption, fontSize: 13, lineHeight: 18, color: colors.text.secondary, marginTop: 2 }, qrCard: { alignItems: 'center', paddingVertical: 20 }, qrCode: { flexDirection: 'row', flexWrap: 'wrap', padding: 7, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }, qrCell: { backgroundColor: '#FFFFFF' }, qrCellDark: { backgroundColor: '#111827' }, qrDescription: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary, textAlign: 'center', marginTop: 14 }, enlargeButton: { flexDirection: 'row', gap: 7, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: '#EAF3FF', marginTop: 13 }, enlargeText: { ...typography.styles.button, fontSize: 14, lineHeight: 20, color: colors.primary }, membersCard: { paddingVertical: 4 }, memberRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }, memberAvatar: { width: 35, height: 35, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF3FF', marginRight: 11 }, memberCopy: { flex: 1 }, memberName: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: colors.text.primary }, memberRelationship: { ...typography.styles.caption, fontSize: 13, lineHeight: 18, color: colors.text.secondary, marginTop: 1 }, infoCard: { paddingVertical: 4 }, infoRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 12 }, infoCopy: { flex: 1, marginLeft: 11 }, infoLabel: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.text.secondary }, infoValue: { ...typography.styles.body, fontSize: 15, lineHeight: 21, color: colors.text.primary, marginTop: 2 }, modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 }, qrModal: { width: '100%', maxWidth: 330, alignItems: 'center', backgroundColor: colors.background.elevated, borderRadius: radius.lg, padding: 24 }, modalTitle: { ...typography.styles.body, fontFamily: fontFamily.bold, fontSize: 18, lineHeight: 24, color: colors.text.primary, textAlign: 'center', marginBottom: 18 }, modalId: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: colors.primary, marginTop: 14 }, closeButton: { alignSelf: 'stretch', minHeight: 48, marginTop: 16, backgroundColor: colors.background.default, borderColor: '#BFDBFE' },
});
