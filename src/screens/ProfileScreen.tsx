import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { LocalizedTextInput as TextInput } from '@/components/common/LocalizedTextInput';
import { BaseCard } from '@/components/cards/BaseCard';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/contexts/AuthContext';
import { watchBarangays, type Barangay } from '@/services/barangays';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export function ProfileScreen({ header }: { header?: ReactNode } = {}) {
  const { user, updateProfile } = useAuth();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(streetAddressOnly(user?.address));
  const [barangays, setBarangays] = useState<Barangay[]>([]);
  const [barangayPickerOpen, setBarangayPickerOpen] = useState(false);
  const [selectedBarangayId, setSelectedBarangayId] = useState(user?.barangayId ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => watchBarangays(setBarangays, () => setError('Barangays could not be loaded. Check your connection and try again.')), []);
  useEffect(() => {
    if (editing) return;
    setName(user?.name ?? '');
    setPhone(user?.phone ?? '');
    setAddress(streetAddressOnly(user?.address));
    setSelectedBarangayId(user?.barangayId ?? '');
  }, [user?.id, user?.name, user?.phone, user?.address, user?.barangayId, editing]);

  const openEditor = () => {
    setName(user?.name ?? ''); setPhone(user?.phone ?? ''); setAddress(streetAddressOnly(user?.address));
    setSelectedBarangayId(user?.barangayId ?? '');
    setError(''); setEditing(true);
  };

  const save = async () => {
    if (!user || saving) return;
    setError('');
    if (!name.trim()) {
      setError('Name is required.');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        name,
        phone,
        address,
        barangayId: user.role === 'RESIDENT' ? selectedBarangayId || null : user.barangayId ?? null,
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const barangayName = humanBarangay(
    barangays.find((item) => item.id === user?.barangayId)?.name ?? user?.barangayId,
  );
  const streetAddress = streetAddressOnly(user?.address);
  const addressValue = [streetAddress, barangayName]
    .filter((value, index, values) => value && (index === 0 || !values[0].toLowerCase().includes(value.toLowerCase())))
    .join(', ') || 'Not set';
  const roleLabel = user?.role === 'LGU_ADMIN' ? 'LGU Admin'
    : user?.role === 'BARANGAY_OFFICIAL' ? 'Barangay Official'
      : 'Resident';
  const details = [
    { icon: 'call-outline' as const, label: 'Mobile Number', value: user?.phone || 'Not set' },
    { icon: 'mail-outline' as const, label: 'Email', value: user?.email || 'Not set' },
    { icon: 'location-outline' as const, label: 'Address', value: addressValue },
  ];

  return (
    <ScreenContainer header={header ?? <AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor="#F8FAFC">
      <Text style={styles.title}>Profile</Text>
      <BaseCard style={styles.profileCard} backgroundColor={colors.background.elevated}>
        <View style={styles.avatar}><Ionicons name="person" size={40} color={colors.primary} /></View>
        <Text style={styles.name}>{user?.name ?? 'Not signed in'}</Text>
        <Text style={styles.role}>{roleLabel}</Text>
        <Pressable style={styles.editButton} onPress={openEditor} accessibilityLabel="Edit Profile">
          <Ionicons name="pencil-outline" size={17} color={colors.primary} />
          <Text style={styles.editText}>Edit Profile</Text>
        </Pressable>
      </BaseCard>

      {user?.role === 'RESIDENT' && user.email && !user.email.endsWith('@ligtas.local') && !user.emailVerified ? <PrimaryButton title="Verify email address" onPress={() => router.push('/verify-email')} /> : null}
      <Text style={styles.sectionTitle}>Personal Information</Text>
      <BaseCard style={styles.detailsCard} backgroundColor={colors.background.elevated}>
        {details.map((detail, index) => (
          <View key={detail.label} style={[styles.detailRow, index > 0 && styles.detailBorder]}>
            <View style={styles.detailIcon}><Ionicons name={detail.icon} size={20} color={colors.primary} /></View>
            <View style={styles.detailCopy}><Text style={styles.detailLabel}>{detail.label}</Text><Text style={styles.detailValue}>{detail.value}</Text></View>
          </View>
        ))}
      </BaseCard>

      <Modal transparent visible={editing} animationType="fade" onRequestClose={() => setEditing(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <Field label="Full Name" value={name} onChangeText={setName} />
            <Field label="Mobile Number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            {user?.role === 'RESIDENT' ? <View style={styles.field}>
              <Text style={styles.fieldLabel}>Barangay</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Choose barangay" style={styles.select} onPress={() => setBarangayPickerOpen(true)}>
                <Text style={styles.selectText}>{selectedBarangayId
                  ? humanBarangay(barangays.find((item) => item.id === selectedBarangayId)?.name ?? selectedBarangayId)
                  : 'Select barangay'}</Text>
                <Ionicons name="chevron-down" size={18} color={colors.text.secondary} />
              </Pressable>
            </View> : null}
            <Field label="Street address (optional)" value={address} onChangeText={setAddress} />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <PrimaryButton title={saving ? 'Saving...' : 'Save Profile'} onPress={save} disabled={saving} style={styles.saveButton} />
            <Pressable onPress={() => setEditing(false)} style={styles.cancelButton}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal transparent visible={barangayPickerOpen} animationType="fade" onRequestClose={() => setBarangayPickerOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.pickerCard}>
            <Text style={styles.modalTitle}>Choose your barangay</Text>
            <ScrollView style={styles.pickerList} keyboardShouldPersistTaps="handled">
              {barangays.map((item) => <Pressable key={item.id} style={styles.pickerOption} onPress={() => { setSelectedBarangayId(item.id); setBarangayPickerOpen(false); }}>
                <Text style={styles.pickerOptionText}>{humanBarangay(item.name)}</Text>
                {item.id === selectedBarangayId ? <Ionicons name="checkmark-circle" size={20} color={colors.primary} /> : null}
              </Pressable>)}
              {!barangays.length ? <Text style={styles.pickerEmpty}>No barangays are available yet.</Text> : null}
            </ScrollView>
            <Pressable style={styles.cancelButton} onPress={() => setBarangayPickerOpen(false)}><Text style={styles.cancelText}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

function humanBarangay(value?: string | null) {
  if (!value) return '';
  const name = value.replace(/^barangay[_\s]*/i, '').replaceAll('_', ' ').trim();
  return name ? `Barangay ${name.replace(/\b\w/g, (letter) => letter.toUpperCase())}` : '';
}

function streetAddressOnly(value?: string | null) {
  const address = value?.trim() ?? '';
  // Some older profiles stored the barangay ID in the address field as well.
  return /^barangay[_\s][\w\s]+$/i.test(address) ? '' : address;
}

function Field({ label, value, onChangeText, keyboardType }: { label: string; value: string; onChangeText: (value: string) => void; keyboardType?: 'phone-pad' }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput value={value} onChangeText={onChangeText} keyboardType={keyboardType} placeholderTextColor={colors.text.disabled} style={styles.input} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: spacing.md, paddingBottom: spacing.xl },
  title: { ...typography.styles.screenTitle, color: colors.text.primary, marginBottom: spacing.md },
  profileCard: { alignItems: 'center', paddingVertical: 24 },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  name: { ...typography.styles.body, fontFamily: fontFamily.bold, fontSize: 20, lineHeight: 27, color: colors.text.primary, textAlign: 'center' },
  role: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary, marginTop: 3 },
  editButton: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 18, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: '#EAF3FF' },
  editText: { ...typography.styles.button, fontSize: 14, lineHeight: 20, color: colors.primary },
  sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary, marginTop: 24, marginBottom: 10 },
  detailsCard: { paddingVertical: 4 },
  detailRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15 },
  detailBorder: { borderTopWidth: 1, borderTopColor: colors.border.default },
  detailIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  detailCopy: { flex: 1 },
  detailLabel: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.text.secondary },
  detailValue: { ...typography.styles.body, fontSize: 15, lineHeight: 21, color: colors.text.primary, marginTop: 2 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalCard: { width: '100%', maxWidth: 360, backgroundColor: colors.background.elevated, borderRadius: radius.lg, padding: spacing.lg },
  modalTitle: { ...typography.styles.title, fontFamily: fontFamily.bold, color: colors.text.primary, marginBottom: spacing.md },
  field: { marginBottom: spacing.md },
  fieldLabel: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.text.primary, marginBottom: 6 },
  input: { minHeight: 46, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border.default, paddingHorizontal: spacing.sm, ...typography.styles.body, color: colors.text.primary },
  select: { minHeight: 46, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border.default, paddingHorizontal: spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.background.elevated },
  selectText: { ...typography.styles.body, color: colors.text.primary },
  pickerCard: { width: '100%', maxWidth: 360, maxHeight: '75%', backgroundColor: colors.background.elevated, borderRadius: radius.lg, padding: spacing.lg },
  pickerList: { maxHeight: 390 },
  pickerOption: { minHeight: 48, borderTopWidth: 1, borderTopColor: colors.border.default, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.sm },
  pickerOptionText: { ...typography.styles.body, color: colors.text.primary },
  pickerEmpty: { ...typography.styles.body, color: colors.text.secondary, paddingVertical: spacing.md },
  error: { ...typography.styles.caption, color: colors.danger, marginBottom: spacing.sm },
  saveButton: { marginTop: spacing.xs },
  cancelButton: { alignItems: 'center', paddingVertical: spacing.md },
  cancelText: { ...typography.styles.button, color: colors.text.secondary },
});
