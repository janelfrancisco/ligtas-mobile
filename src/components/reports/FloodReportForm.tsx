import { ReportLocationPicker } from './ReportLocationPicker';
import { hasValidReportLocation, reportLocationInput, type ReportLocation } from '@/services/reportLocations';
import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { Pressable, StyleSheet, View } from 'react-native';

import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { LocalizedTextInput as TextInput } from '@/components/common/LocalizedTextInput';
import { UploadPhotoCard } from '@/components/reports/UploadPhotoCard';
import type { FloodReportInput } from '@/services/reports';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type Props = { onBack: () => void; onSubmit: (payload: FloodReportInput) => void; submitting?: boolean };
const levels = ['Ankle Deep', 'Knee Deep', 'Waist Deep', 'Chest Deep'];
export function FloodReportForm({ onBack, onSubmit, submitting = false }: Props) {
  const [level, setLevel] = useState('');
  const [location, setLocation] = useState<ReportLocation>({ address: '' });
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const canSubmit = Boolean(level && hasValidReportLocation(location) && description.trim());
  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.82,
      allowsEditing: false,
    });

    if (!result.canceled) setPhotoUri(result.assets[0]?.uri ?? null);
  };

  return <View style={styles.form}><View style={styles.top}><Pressable onPress={onBack}><Text style={styles.back}>‹ Back</Text></Pressable><View style={styles.badge}><Text style={styles.badgeText}>FLOODING</Text></View></View><Text style={styles.label}>Water Level</Text><View style={styles.options}>{levels.map((item) => <Pressable key={item} onPress={() => setLevel(item)} style={[styles.option, level === item && styles.selected]}><Text style={styles.optionText}>{item}</Text><Text style={styles.depth}>{item === 'Ankle Deep' ? '0-10cm' : item === 'Knee Deep' ? '10-50cm' : item === 'Waist Deep' ? '50-100cm' : '100cm+'}</Text></Pressable>)}</View><ReportLocationPicker value={location} onChange={setLocation} /><Field label="Description" placeholder="Describe what you see..." value={description} onChangeText={setDescription} multiline /><Text style={styles.label}>Photo (optional)</Text><UploadPhotoCard photoUri={photoUri} onPress={pickPhoto} /><PrimaryButton title={submitting ? 'Submitting...' : 'Submit Report'} onPress={() => onSubmit({ waterLevel: level, ...reportLocationInput(location), description: description.trim(), photoUri })} disabled={!canSubmit || submitting} style={styles.submit} textStyle={styles.submitText} /></View>;
}
function Field({ label, placeholder, value, onChangeText, multiline = false }: { label: string; placeholder: string; value: string; onChangeText: (value: string) => void; multiline?: boolean }) { return <View><Text style={styles.label}>{label}</Text><TextInput placeholder={placeholder} placeholderTextColor={colors.text.disabled} value={value} onChangeText={onChangeText} multiline={multiline} style={[styles.input, multiline && styles.textarea]} /></View>; }
const styles = StyleSheet.create({ form: { gap: spacing.sm, paddingTop: spacing.lg }, top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }, back: { ...typography.styles.button, fontSize: 15, lineHeight: 21, color: colors.primary }, badge: { backgroundColor: colors.primary, borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 5 }, badgeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 16, color: colors.text.inverse }, label: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 19, color: colors.text.primary, marginTop: spacing.xs }, options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, option: { width: '47.8%', minHeight: 58, borderWidth: 1, borderColor: '#D6E3FB', borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }, selected: { borderColor: colors.primary, backgroundColor: '#EAF3FF' }, optionText: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.text.primary }, depth: { ...typography.styles.caption, fontSize: 12, lineHeight: 16, color: colors.text.secondary, marginTop: 2 }, input: { height: 46, borderRadius: radius.md, backgroundColor: colors.surface.elevated, paddingHorizontal: spacing.sm, ...typography.styles.body, fontSize: 13, lineHeight: 18, color: colors.text.primary }, textarea: { height: 86, paddingTop: spacing.sm, textAlignVertical: 'top' }, submit: { marginTop: spacing.sm, minHeight: 50 }, submitText: { fontSize: 16, lineHeight: 22 } });
