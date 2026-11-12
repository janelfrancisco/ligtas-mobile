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
import QRCode from 'react-native-qrcode-svg';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { createHousehold, watchHousehold, requestHouseholdMembership, watchHouseholdRequests, decideHouseholdRequest, saveHouseholdWithMembers, type HouseholdMember, type HouseholdRequest, type HouseholdRecord } from '@/services/households';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAndroidBack } from '@/hooks/useAndroidBack';
import { shareHouseholdQr } from '@/services/householdQrSharing';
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
  const { user } = useAuth();
  const [error, setError] = useState('');
  const [view, setView] = useState<ViewState>('landing');
  const [household, setHousehold] = useState<Household | null>(null);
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
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor="#F8FAFC">
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!user?.householdId ? <MembershipRequests key={user?.id ?? 'guest'} /> : null}
      {view === 'landing' ? <Landing onCreate={() => setView('create')} onJoin={() => setView('join')} /> : null}
      {view === 'join' ? <JoinHousehold onBack={() => setView('landing')} /> : null}
      {view === 'create' ? <CreateHousehold onBack={() => setView('landing')} onCreate={showDashboard} /> : null}
      {view === 'dashboard' && household ? <HouseholdDashboard household={household} /> : null}
    </ScreenContainer>
  );
}

function Landing({ onCreate, onJoin }: { onCreate: () => void; onJoin: () => void }) {
  return <View style={styles.landing}><View style={styles.heroIcon}><Ionicons name="home-outline" size={62} color={colors.primary} /></View><Text style={styles.pageTitle}>Household</Text><Text style={styles.landingText}>To access evacuation check-in and household QR features, you must belong to a registered household.</Text><PrimaryButton title="Create Household" onPress={onCreate} style={styles.primaryAction} textStyle={styles.actionText} /><SecondaryButton title="Join Household" onPress={onJoin} style={styles.secondaryAction} textStyle={styles.secondaryActionText} /></View>;
}

function MembershipRequests({ householdId }: { householdId?: string }) {
  const { user } = useAuth();
  const [requests, setRequests] = useState<HouseholdRequest[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!user?.id) return;
    return watchHouseholdRequests(householdId ?? null, setRequests, () => setError('Unable to load membership requests.'));
  }, [householdId, user?.id]);
  const decide = async (request: HouseholdRequest, approve: boolean) => {
    if (busy) return;
    setBusy(request.id); setError('');
    try { await decideHouseholdRequest(request, approve); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to update request.'); }
    finally { setBusy(''); }
  };
  return <View>{requests.filter((request) => !householdId || request.status === 'Pending').map((request) =>
    <BaseCard key={request.id} style={styles.formCard}>
      <Text style={styles.label}>{householdId ? request.name : 'Household membership request'}</Text>
      <Text>{request.relationship} - {request.status}</Text>
      {householdId && request.status === 'Pending' ? <View style={{ flexDirection: 'row', gap: 12 }}>
        <PrimaryButton title="Approve" disabled={!!busy} onPress={() => decide(request, true)} />
        <SecondaryButton title="Reject" disabled={!!busy} onPress={() => decide(request, false)} />
      </View> : null}
    </BaseCard>)}
    {error ? <Text style={styles.error}>{error}</Text> : null}
  </View>;
}
function JoinHousehold({ onBack }: { onBack: () => void }) {
  const [householdId, setHouseholdId] = useState('');
  const [relationship, setRelationship] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [scanner, setScanner] = useState(false);
  const join = async () => {
    if (busy) return;
    Keyboard.dismiss();
    setBusy(true); setError('');
    try { await requestHouseholdMembership(householdId, relationship); onBack(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to send request.'); }
    finally { setBusy(false); }
  };
  return <View><BackButton onPress={onBack} /><Text style={styles.pageTitle}>Join Household</Text>
    <BaseCard style={styles.formCard}>
      <FormField label="Household ID or Reference" value={householdId} setValue={setHouseholdId} placeholder="HH-00001 or scan QR" />
      <SecondaryButton title="Scan Household QR" disabled={busy} onPress={() => { Keyboard.dismiss(); setScanner(true); }} />
      <FormField label="Relationship to Head" value={relationship} setValue={setRelationship} placeholder="e.g. Daughter" />
      {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
    </BaseCard><PrimaryButton title={busy ? 'Sending...' : 'Request Membership'} disabled={busy} onPress={join} style={styles.bottomAction} />
    {scanner ? <HouseholdScanner onClose={() => setScanner(false)} onScan={(reference) => {
      setHouseholdId(reference);
      setError('');
      setScanner(false);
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
        <PrimaryButton title="Cancel" onPress={close} style={scannerStyles.cancel} />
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
  const [name, setName] = useState(''); const [street, setStreet] = useState(''); const barangay = user?.barangayId ? reportBarangayLabel(user.barangayId) : ''; const [contact, setContact] = useState(user?.phone ?? ''); const [head, setHead] = useState(user?.name ?? '');
  const [memberName, setMemberName] = useState(''); const [relationship, setRelationship] = useState(''); const [members, setMembers] = useState<Member[]>([]); const [error, setError] = useState('');
  const addMember = () => { if (!memberName.trim() || !relationship.trim()) return; setMembers((current) => [...current, { id: `${Date.now()}`, name: memberName.trim(), relationship: relationship.trim() }]); setMemberName(''); setRelationship(''); };
  const create = async () => {
    if (busy) return;
    if (!name.trim() || !street.trim() || !barangay.trim() || !contact.trim() || !head.trim()) { setError('Complete all Household Info fields before creating your household.'); return; }
    setBusy(true);
    const headMember: Member = { id: 'head', name: head.trim(), relationship: 'Head of Household' };
    try {
      const household = await createHousehold({ name: name.trim(), street: street.trim(), barangay: barangay.trim(), contact: contact.trim(), head: head.trim(), members: [headMember, ...members.filter((member) => member.name !== headMember.name)] });
      onCreate(household);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create household.');
    } finally { setBusy(false); }
  };
  return <View><BackButton onPress={onBack} /><Text style={styles.pageTitle}>Create Household</Text><Text style={styles.pageSubtitle}>Register your household details for evacuation check-in.</Text><Text style={styles.sectionTitle}>Household Info</Text><BaseCard style={styles.formCard}>{[{ label: 'Household Name', value: name, setValue: setName, placeholder: 'e.g. Dela Cruz Household' }, { label: 'House No. / Street', value: street, setValue: setStreet, placeholder: 'e.g. 24 Rizal Street' }, { label: 'Barangay', value: barangay, editable: false, placeholder: 'e.g. Borol 1st' }, { label: 'Contact Number', value: contact, setValue: setContact, placeholder: 'e.g. 0917 123 4567', keyboardType: 'phone-pad' as const }, { label: 'Head of Household', value: head, setValue: setHead, placeholder: 'Full name' }].map((field) => <FormField key={field.label} {...field} />)}</BaseCard><Text style={styles.sectionTitle}>Household Members</Text><BaseCard style={styles.formCard}>{members.length ? members.map((member) => <MemberRow key={member.id} member={member} onRemove={() => setMembers((current) => current.filter((item) => item.id !== member.id))} />) : <Text style={styles.emptyMembers}>Add the people who live in this household.</Text>}<View style={styles.addMemberForm}><TextInput value={memberName} onChangeText={setMemberName} placeholder="Member name" placeholderTextColor={colors.text.disabled} style={styles.input} /><TextInput value={relationship} onChangeText={setRelationship} placeholder="Relationship" placeholderTextColor={colors.text.disabled} style={styles.input} /><Pressable style={styles.addMemberButton} onPress={addMember}><Ionicons name="add" size={19} color={colors.primary} /><Text style={styles.addMemberText}>Add Member</Text></Pressable></View></BaseCard>{error ? <Text style={styles.error}>{error}</Text> : null}<PrimaryButton title={busy ? "Creating..." : "Create Household"} disabled={busy} onPress={create} style={styles.bottomAction} textStyle={styles.actionText} /></View>;
}

function HouseholdDashboard({ household }: { household: Household }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { width } = useWindowDimensions();
  const [qrVisible, setQrVisible] = useState(false);
  const [sharing, setSharing] = useState(false);
  const sharingRef = useRef(false);
  const qr = useRef<Svg | null>(null);
  const isHead = household.createdBy === user?.id;
  const [editVisible, setEditVisible] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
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

  return <View>
    <Text style={styles.pageTitle}>Household</Text>
    <BaseCard style={styles.summaryCard}>
      <View style={styles.summaryIcon}><Ionicons name="home" size={25} color={colors.primary} /></View>
      <View style={styles.summaryCopy}>
        <Text style={styles.householdName}>{household.name}</Text>
        <Text style={styles.householdId}>Household ID: {household.displayId ?? household.id}</Text>
        <Text style={styles.memberCount}>{household.members.length} household member{household.members.length === 1 ? '' : 's'}</Text>
      </View>
    </BaseCard>
    {isHead ? <View style={styles.householdActions}>
      <SecondaryButton title="Edit Household" onPress={() => setEditVisible(true)} style={styles.householdActionButton} textStyle={styles.secondaryActionText} />
    </View> : null}
    <Text style={styles.sectionTitle}>Household QR Code</Text>
    <BaseCard style={styles.qrCard}>
      <HouseholdQr value={householdQr(household.id)} size={132} reference={household.displayId ?? household.id} imageRef={qr} />
      <Text style={styles.qrDescription}>Show this Household QR code to Barangay Officials during evacuation check-in.</Text>
      <Pressable style={styles.enlargeButton} onPress={() => setQrVisible(true)}><Ionicons name="expand-outline" size={18} color={colors.primary} /><Text style={styles.enlargeText}>Enlarge QR Code</Text></Pressable>
    </BaseCard>
    {isHead ? <MembershipRequests householdId={household.id} /> : null}
    <Text style={styles.sectionTitle}>Household Members</Text>
    <BaseCard style={styles.membersCard}>{household.members.map((member) => <MemberRow key={member.id} member={member} />)}</BaseCard>
    {isHead ? <SecondaryButton title="Add Household Member" onPress={() => setAddingMember(true)} style={{ ...styles.householdActionButton, marginTop: spacing.md }} textStyle={styles.secondaryActionText} /> : null}
    <Text style={styles.sectionTitle}>Household Information</Text>
    <BaseCard style={styles.infoCard}><InfoRow icon="location-outline" label="Address" value={`${household.street}, ${household.barangay}`} /><InfoRow icon="call-outline" label="Contact Number" value={household.contact} /><InfoRow icon="person-outline" label="Head of Household" value={household.head} /></BaseCard>
    <Modal transparent visible={qrVisible} animationType="fade" onRequestClose={() => setQrVisible(false)}>
      <Pressable style={styles.modalOverlay} onPress={() => setQrVisible(false)}>
        <Pressable style={styles.qrModal} onPress={() => {}}>
          <Text style={styles.modalTitle}>{household.name}</Text><HouseholdQr value={householdQr(household.id)} size={Math.min(228, width - 96)} reference={household.displayId ?? household.id} />
          <PrimaryButton title="Share Household QR" disabled={sharing} onPress={() => void shareHousehold()} style={styles.closeButton} />
          <PrimaryButton title="Close" onPress={() => setQrVisible(false)} style={styles.closeButton} />
        </Pressable>
      </Pressable>
    </Modal>
    {editVisible ? <EditHouseholdModal household={household} onClose={() => setEditVisible(false)} /> : null}
    {addingMember ? <EditHouseholdModal household={household} addOnly onClose={() => setAddingMember(false)} /> : null}
  </View>;
}

function EditHouseholdModal({ household, onClose, addOnly = false }: { household: Household; onClose: () => void; addOnly?: boolean }) {
  const [original] = useState(household);
  const [name, setName] = useState(household.name);
  const [street, setStreet] = useState(household.street);
  const [contact, setContact] = useState(household.contact);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [members, setMembers] = useState<HouseholdMember[]>(household.members.map(member => ({ ...member })));
  const [memberName, setMemberName] = useState('');
  const [relationship, setRelationship] = useState('');
  const saving = useRef(false);
  const updateMember = (id: string, field: 'name' | 'relationship', value: string) => {
    setMembers(current => current.map(member => member.id === id ? { ...member, [field]: value } : member));
  };
  const save = async () => {
    if (saving.current) return;
    if (addOnly && (!memberName.trim() || !relationship.trim())) {
      setError('Enter the member name and relationship.'); return;
    }
    const nextMembers = addOnly ? [...members, { id: randomUUID(), name: memberName.trim(), relationship: relationship.trim() }] : members;
    if (nextMembers.some(member => !member.name.trim() || !member.relationship.trim())) {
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
    <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.editModal, { maxHeight: '90%', padding: 0, overflow: 'hidden' }]}>
      <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22 }}>
        <Text style={styles.modalTitle}>{addOnly ? 'Add Household Member' : 'Edit Household'}</Text>
        {!addOnly ? <>
        <FormField label="Household Name" value={name} setValue={setName} placeholder="Household name" editable={!busy} />
        <FormField label="House No. / Street" value={street} setValue={setStreet} placeholder="Street address" editable={!busy} />
        <FormField label="Contact Number" value={contact} setValue={setContact} placeholder="09XX XXX XXXX" keyboardType="phone-pad" editable={!busy} />
        <Text style={styles.sectionTitle}>Household Members</Text>
        {members.map((member, index) => <View key={member.id}>
          <FormField label={`Member ${index + 1} name`} value={member.name} setValue={value => updateMember(member.id, 'name', value)} placeholder="Full name" editable={!busy} />
          <FormField label="Relationship to Head" value={member.relationship} setValue={value => updateMember(member.id, 'relationship', value)} placeholder="Relationship" editable={!busy && member.id !== 'head'} />
        </View>)}
        </> : null}
        {addOnly ? <>
        <FormField label="Member name" value={memberName} setValue={setMemberName} placeholder="Full name" editable={!busy} />
        <FormField label="Relationship to Head" value={relationship} setValue={setRelationship} placeholder="e.g. Daughter" editable={!busy} />
        </> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PrimaryButton title={busy ? 'Saving…' : addOnly ? 'Add Member' : 'Save Changes'} disabled={busy} onPress={() => void save()} style={styles.closeButton} />
        <SecondaryButton title="Cancel" disabled={busy} onPress={onClose} style={{ ...styles.closeButton, backgroundColor: colors.background.default, borderColor: colors.danger }} textStyle={{ ...styles.secondaryActionText, color: colors.danger }} />
      </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

function BackButton({ onPress }: { onPress: () => void }) { return <Pressable style={styles.backButton} onPress={onPress}><Ionicons name="arrow-back" size={21} color={colors.text.primary} /><Text style={styles.backText}>Back</Text></Pressable>; }
function FormField({ label, value, setValue, placeholder, keyboardType, editable = true }: { label: string; value: string; setValue?: (value: string) => void; placeholder: string; keyboardType?: 'phone-pad'; editable?: boolean }) { return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={setValue} placeholder={placeholder} placeholderTextColor={colors.text.disabled} keyboardType={keyboardType} editable={editable} style={styles.input} /></View>; }
function MemberRow({ member, onRemove }: { member: Member; onRemove?: () => void }) { return <View style={styles.memberRow}><View style={styles.memberAvatar}><Ionicons name="person" size={17} color={colors.primary} /></View><View style={styles.memberCopy}><Text style={styles.memberName}>{member.name}</Text><Text style={styles.memberRelationship}>{member.relationship}</Text></View>{onRemove ? <Pressable onPress={onRemove} hitSlop={8}><Ionicons name="close-circle-outline" size={21} color={colors.text.secondary} /></Pressable> : null}</View>; }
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
  content: { paddingHorizontal: 24, paddingTop: spacing.md, paddingBottom: spacing.xl, backgroundColor: '#F8FAFC' }, landing: { alignItems: 'center', paddingTop: 40 }, heroIcon: { width: 124, height: 124, borderRadius: 62, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }, pageTitle: { ...typography.styles.screenTitle, color: colors.text.primary, marginBottom: 7 }, landingText: { ...typography.styles.body, fontSize: 15, lineHeight: 22, color: colors.text.secondary, textAlign: 'center', maxWidth: 315 }, primaryAction: { alignSelf: 'stretch', minHeight: 52, marginTop: 26 }, secondaryAction: { alignSelf: 'stretch', minHeight: 52, marginTop: 12, borderColor: colors.primary, backgroundColor: colors.background.default }, actionText: { fontSize: 15, lineHeight: 21 }, secondaryActionText: { fontSize: 15, lineHeight: 21, color: colors.primary }, backButton: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginBottom: 18 }, backText: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 15, lineHeight: 21, color: colors.text.primary }, pageSubtitle: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.secondary, marginBottom: 20 }, sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary, marginTop: 20, marginBottom: 10 }, formCard: { padding: 16 }, label: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 18, color: colors.text.primary, marginBottom: 6 }, input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: '#CBD5E1', paddingHorizontal: 12, ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.primary, backgroundColor: colors.background.default }, inputError: { borderColor: colors.danger }, helper: { ...typography.styles.caption, fontSize: 13, lineHeight: 18, color: colors.text.secondary, marginTop: 8 }, error: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.danger, marginTop: 10 }, bottomAction: { minHeight: 52, marginTop: 22 }, field: { marginBottom: 13 }, emptyMembers: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary }, addMemberForm: { gap: 9, marginTop: 14 }, addMemberButton: { minHeight: 42, borderRadius: radius.md, borderWidth: 1, borderColor: '#BFDBFE', backgroundColor: '#EAF3FF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }, addMemberText: { ...typography.styles.button, fontSize: 14, lineHeight: 20, color: colors.primary }, summaryCard: { flexDirection: 'row', alignItems: 'center', padding: 17 }, householdActions: { gap: 9, marginTop: 12 }, householdActionButton: { minHeight: 44, borderColor: '#BFDBFE', backgroundColor: colors.background.default }, editModal: { width: '100%', maxWidth: 390, backgroundColor: colors.background.elevated, borderRadius: radius.lg, padding: 22 }, summaryIcon: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginRight: 13 }, summaryCopy: { flex: 1 }, householdName: { ...typography.styles.body, fontFamily: fontFamily.bold, fontSize: 18, lineHeight: 24, color: colors.text.primary }, householdId: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.primary, marginTop: 2 }, memberCount: { ...typography.styles.caption, fontSize: 13, lineHeight: 18, color: colors.text.secondary, marginTop: 2 }, qrCard: { alignItems: 'center', paddingVertical: 20 }, qrCode: { flexDirection: 'row', flexWrap: 'wrap', padding: 7, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' }, qrCell: { backgroundColor: '#FFFFFF' }, qrCellDark: { backgroundColor: '#111827' }, qrDescription: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary, textAlign: 'center', marginTop: 14 }, enlargeButton: { flexDirection: 'row', gap: 7, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: '#EAF3FF', marginTop: 13 }, enlargeText: { ...typography.styles.button, fontSize: 14, lineHeight: 20, color: colors.primary }, membersCard: { paddingVertical: 4 }, memberRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }, memberAvatar: { width: 35, height: 35, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF3FF', marginRight: 11 }, memberCopy: { flex: 1 }, memberName: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: colors.text.primary }, memberRelationship: { ...typography.styles.caption, fontSize: 13, lineHeight: 18, color: colors.text.secondary, marginTop: 1 }, infoCard: { paddingVertical: 4 }, infoRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 12 }, infoCopy: { flex: 1, marginLeft: 11 }, infoLabel: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.text.secondary }, infoValue: { ...typography.styles.body, fontSize: 15, lineHeight: 21, color: colors.text.primary, marginTop: 2 }, modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 }, qrModal: { width: '100%', maxWidth: 330, alignItems: 'center', backgroundColor: colors.background.elevated, borderRadius: radius.lg, padding: 24 }, modalTitle: { ...typography.styles.body, fontFamily: fontFamily.bold, fontSize: 18, lineHeight: 24, color: colors.text.primary, textAlign: 'center', marginBottom: 18 }, modalId: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: colors.primary, marginTop: 14 }, closeButton: { alignSelf: 'stretch', marginTop: 20 },
});
