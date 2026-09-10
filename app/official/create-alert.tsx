import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { LocalizedTextInput as TextInput } from '@/components/common/LocalizedTextInput';
import { BarangayOfficialHeader } from '@/components/layout/BarangayOfficialHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  createOfficialAlert,
  type OfficialAlertCategory,
  type OfficialAlertPriority,
} from '@/services/officialAlerts';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

const categories: OfficialAlertCategory[] = [
  'Flood Warning',
  'Evacuation Notice',
  'Road Advisory',
  'Weather Advisory',
  'General Announcement',
];

const priorities: OfficialAlertPriority[] = ['Normal', 'High', 'Critical'];

const barangays = [
  { id: 'barangay_borol_1st', name: 'Borol 1st' },
  { id: 'barangay_borol_2nd', name: 'Borol 2nd' },
  { id: 'barangay_dalig', name: 'Dalig' },
  { id: 'barangay_longos', name: 'Longos' },
  { id: 'barangay_panginay', name: 'Panginay' },
  { id: 'barangay_pulong_gubat', name: 'Pulong Gubat' },
  { id: 'barangay_san_juan', name: 'San Juan' },
  { id: 'barangay_santol', name: 'Santol' },
  { id: 'barangay_wawa', name: 'Wawa' },
];

export default function CreateOfficialAlert() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [category, setCategory] = useState<OfficialAlertCategory>('Flood Warning');
  const [priority, setPriority] = useState<OfficialAlertPriority>('High');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [barangayIds, setBarangayIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const scopeText = useMemo(() => {
    if (!barangayIds.length) return 'All barangays in Balagtas';
    if (barangayIds.length === 1) return barangays.find((item) => item.id === barangayIds[0])?.name ?? 'Selected barangay';
    return `${barangayIds.length} barangays selected`;
  }, [barangayIds]);

  const canCreateAlerts = user?.role === 'LGU_ADMIN';

  const toggleBarangay = (id: string) => {
    setBarangayIds((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id]);
  };

  const submit = async (publish: boolean) => {
    if (submitting) return;
    if (!title.trim() || !message.trim()) {
      Alert.alert(t('Missing details'), t('Please add an alert title and message.'));
      return;
    }

    setSubmitting(true);
    try {
      const id = await createOfficialAlert({ category, priority, title, message, barangayIds }, publish);
      Alert.alert(
        t(publish ? 'Alert published' : 'Draft saved'),
        t(publish
          ? 'Residents in the selected coverage area can now see this alert.'
          : 'The alert was saved as a draft for LGU/MDRRMO review.'),
        [{ text: t('View alert'), onPress: () => router.replace(`/official/alert-details?alertId=${id}`) }],
      );
    } catch (error) {
      Alert.alert(t('Alert failed'), t(error instanceof Error ? error.message : 'Unable to save alert.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer
      header={<BarangayOfficialHeader />}
      scrollable
      contentContainerStyle={styles.content}
      backgroundColor={colors.background.default}
    >
      <View style={styles.inner}>
        <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button">
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.title}>Create Alert</Text>
        <Text style={styles.subtitle}>
          Official alerts, announcements, advisories, and evacuation instructions.
        </Text>

        {!canCreateAlerts ? (
          <View style={styles.notice}>
            <Ionicons name="lock-closed-outline" size={19} color={colors.warning} />
            <Text style={styles.noticeText}>
              The paper restricts alert creation and dissemination to LGU/MDRRMO personnel.
            </Text>
          </View>
        ) : null}

        <Text style={styles.label}>Alert Type</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {categories.map((item) => <Chip key={item} label={item} active={category === item} onPress={() => setCategory(item)} />)}
        </ScrollView>

        <Text style={styles.label}>Severity</Text>
        <View style={styles.grid}>
          {priorities.map((item) => <Chip key={item} label={item} active={priority === item} onPress={() => setPriority(item)} />)}
        </View>

        <Text style={styles.label}>Coverage Area</Text>
        <Text style={styles.help}>{scopeText}</Text>
        <View style={styles.grid}>
          {barangays.map((item) => (
            <Chip
              key={item.id}
              label={item.name}
              active={barangayIds.includes(item.id)}
              onPress={() => toggleBarangay(item.id)}
            />
          ))}
        </View>

        <Text style={styles.label}>Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Flood warning for low-lying areas"
          placeholderTextColor={colors.text.disabled}
          style={styles.input}
        />

        <Text style={styles.label}>Message</Text>
        <TextInput
          value={message}
          onChangeText={setMessage}
          placeholder="Write the instruction or advisory residents should follow."
          placeholderTextColor={colors.text.disabled}
          multiline
          textAlignVertical="top"
          style={[styles.input, styles.message]}
        />

        <View style={styles.actions}>
          <Pressable
            disabled={!canCreateAlerts || submitting}
            onPress={() => submit(false)}
            style={[styles.secondaryButton, (!canCreateAlerts || submitting) && styles.disabled]}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>Save Draft</Text>
          </Pressable>
          <Pressable
            disabled={!canCreateAlerts || submitting}
            onPress={() => submit(true)}
            style={[styles.primaryButton, (!canCreateAlerts || submitting) && styles.disabled]}
            accessibilityRole="button"
          >
            <Ionicons name="send" size={17} color={colors.text.inverse} />
            <Text style={styles.primaryText}>{submitting ? 'Saving...' : 'Publish'}</Text>
          </Pressable>
        </View>
      </View>
    </ScreenContainer>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[styles.chip, active && styles.chipOn]}
    >
      <Text style={[styles.chipText, active && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: 116 },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, minHeight: 38, marginBottom: 10 },
  backText: { ...typography.styles.button, color: colors.primary },
  title: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 25, lineHeight: 32, color: colors.text.primary },
  subtitle: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.secondary, marginTop: 5, marginBottom: 16 },
  notice: { flexDirection: 'row', gap: 9, padding: 12, borderRadius: radius.md, backgroundColor: '#FFF8E6', borderWidth: 1, borderColor: '#FDE68A', marginBottom: 16 },
  noticeText: { ...typography.styles.body, flex: 1, fontSize: 13, lineHeight: 19, color: '#92400E' },
  label: { ...typography.styles.body, fontFamily: fontFamily.bold, fontSize: 15, color: colors.text.primary, marginTop: 15, marginBottom: 8 },
  help: { ...typography.styles.caption, color: colors.text.secondary, marginTop: -4, marginBottom: 8 },
  chipRow: { gap: 8, paddingRight: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 37, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border.default, backgroundColor: colors.background.default, paddingHorizontal: 13, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.styles.button, fontFamily: fontFamily.medium, fontSize: 13, color: colors.text.secondary },
  chipTextOn: { color: colors.text.inverse },
  input: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border.default, backgroundColor: colors.surface.card, paddingHorizontal: 13, color: colors.text.primary, fontFamily: fontFamily.regular, fontSize: 15 },
  message: { minHeight: 126, paddingTop: 12, lineHeight: 22 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  secondaryButton: { flex: 1, minHeight: 46, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { ...typography.styles.button, color: colors.primary },
  primaryButton: { flex: 1, minHeight: 46, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  primaryText: { ...typography.styles.button, color: colors.text.inverse },
  disabled: { opacity: 0.55 },
});
