import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { PrimaryButton } from "@/components/buttons/PrimaryButton";
import { LocalizedText as Text } from "@/components/common/LocalizedText";
import { LocalizedTextInput as TextInput } from "@/components/common/LocalizedTextInput";
import { UploadPhotoCard } from "@/components/reports/UploadPhotoCard";
import { ReportLocationPicker } from './ReportLocationPicker';
import { hasReportPoint, hasValidReportLocation, reportLocationInput, type ReportLocation } from '@/services/reportLocations';
import type { RoadReportInput } from "@/services/reports";
import { roadCauseValue } from '@/services/roadCause';
import { colors, fontFamily, radius, spacing, typography } from "@/theme";

type Props = {
  onBack: () => void;
  onSubmit: (payload: RoadReportInput) => void;
  submitting?: boolean;
};
const statuses = ["Passable", "Limited Access", "Not Passable"];
const floodLevels = [
  "None",
  "Gutter Level",
  "Gutter Deep",
  "Knee Level",
  "Above Knee Level",
];
const causes = ["Flooding", "Fallen Tree", "Debris", "Others"];
export function RoadReportForm({
  onBack,
  onSubmit,
  submitting = false,
}: Props) {
  const [status, setStatus] = useState("");
  const [cause, setCause] = useState("");
  const [otherCause, setOtherCause] = useState('');
  const [floodingLevel, setFloodingLevel] = useState("");
  const [location, setLocation] = useState<ReportLocation>({ address: '' });
  const [description, setDescription] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const canSubmit = Boolean(status && floodingLevel && cause && (cause !== 'Others' || otherCause.trim()) && hasValidReportLocation(location) && description.trim());

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.82,
      allowsEditing: false,
    });

    if (!result.canceled) setPhotoUri(result.assets[0]?.uri ?? null);
  };

  const submit = () => {
    if (!canSubmit || !hasReportPoint(location) || submitting) return;
    onSubmit({
      roadStatus: status,
      floodingLevel,
      cause: roadCauseValue(cause, otherCause),
      ...reportLocationInput(location),
      description: description.trim(),
      photoUri,
    } as RoadReportInput);
  };

  return (
    <View style={styles.form}>
      <View style={styles.top}>
        <Pressable onPress={onBack}>
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>ROAD UPDATE</Text>
        </View>
      </View>
      <Choice
        label="Road Status"
        options={statuses}
        value={status}
        onChange={setStatus}
      />
      <Choice
        label="Flooding Level"
        options={floodLevels}
        value={floodingLevel}
        onChange={setFloodingLevel}
      />
      <Choice
        label="Cause"
        options={causes}
        value={cause}
        onChange={setCause}
      />
      {cause === 'Others' ? <Field label="Specify other cause" placeholder="Describe the other cause" value={otherCause} onChangeText={setOtherCause} maxLength={200} /> : null}
      <ReportLocationPicker value={location} onChange={setLocation} />
      <Field
        label="Description"
        placeholder="Describe what you see..."
        value={description}
        onChangeText={setDescription}
        multiline
      />

      <Text style={styles.label}>Photo (optional)</Text>
      <UploadPhotoCard photoUri={photoUri} onPress={pickPhoto} />
      <PrimaryButton
        title={submitting ? "Submitting..." : "Submit Report"}
        onPress={submit}
        disabled={!canSubmit || submitting}
        style={styles.submit}
        textStyle={styles.submitText}
      />
    </View>
  );
}
function Choice({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.options}>
        {options.map((item) => (
          <Pressable
            key={item}
            onPress={() => onChange(item)}
            style={[styles.option, value === item && styles.selected]}
          >
            <Text style={styles.optionText}>{item}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
function Field({
  label,
  placeholder,
  value,
  onChangeText,
  multiline = false,
  maxLength,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  maxLength?: number;
}) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholder={placeholder}
        placeholderTextColor={colors.text.disabled}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        accessibilityLabel={label}
        maxLength={maxLength}
        style={[styles.input, multiline && styles.textarea]}
      />
    </View>
  );
}
const styles = StyleSheet.create({
  form: { gap: spacing.sm, paddingTop: spacing.lg },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xs,
  },
  back: {
    ...typography.styles.button,
    fontSize: 15,
    lineHeight: 21,
    color: colors.primary,
  },
  badge: {
    backgroundColor: "#F97316",
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  badgeText: {
    ...typography.styles.caption,
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.inverse,
  },
  label: {
    ...typography.styles.caption,
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.text.primary,
    marginTop: spacing.xs,
  },
  options: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  option: {
    minHeight: 47,
    flexGrow: 1,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: "#D6E3FB",
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  selected: { borderColor: colors.primary, backgroundColor: "#EAF3FF" },
  optionText: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    color: colors.text.primary,
  },
  input: {
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.surface.elevated,
    paddingHorizontal: spacing.sm,
    ...typography.styles.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.primary,
  },
  textarea: { height: 86, paddingTop: spacing.sm, textAlignVertical: "top" },
  submit: { marginTop: spacing.sm, minHeight: 50 },
  submitText: { fontSize: 16, lineHeight: 22 },
  suggestionsBox: {
    maxHeight: 220,
    borderRadius: radius.md,
    backgroundColor: colors.surface.default,
    borderWidth: 1,
    borderColor: "#D6E3FB",
    marginTop: 4,
    overflow: "hidden",
  },
  suggestionItem: {
    paddingVertical: 12,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
  },
  suggestionText: {
    ...typography.styles.body,
    fontSize: 13,
    color: colors.text.primary,
  },
  confirmedTag: {
    ...typography.styles.caption,
    fontSize: 12,
    color: colors.success,
    marginTop: 4,
  },
});
