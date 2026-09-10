import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { PrimaryButton } from "@/components/buttons/PrimaryButton";
import { LocalizedText as Text } from "@/components/common/LocalizedText";
import { LocalizedTextInput as TextInput } from "@/components/common/LocalizedTextInput";
import { UploadPhotoCard } from "@/components/reports/UploadPhotoCard";
import {
  searchRoadsByQuery,
  type RoadSuggestion,
} from "@/services/nearestRoad";
import type { RoadReportInput } from "@/services/reports";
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
const causes = ["Flooding", "Fallen Tree", "Debris", "Other"];
export function RoadReportForm({
  onBack,
  onSubmit,
  submitting = false,
}: Props) {
  const [status, setStatus] = useState("");
  const [cause, setCause] = useState("");
  const [floodingLevel, setFloodingLevel] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [reportPoint, setReportPoint] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [selectedRoadId, setSelectedRoadId] = useState<string | null>(null);

  const canSubmit = Boolean(
    status && floodingLevel && cause && location.trim() && description.trim(),
  );

  const suggestions: RoadSuggestion[] = useMemo(() => {
    if (selectedRoadId) return [];
    return searchRoadsByQuery(location);
  }, [location, selectedRoadId]);

  const onLocationChange = (value: string) => {
    setLocation(value);
    setSelectedRoadId(null);
  };

  const pickSuggestion = (suggestion: RoadSuggestion) => {
    setLocation(suggestion.name);
    setSelectedRoadId(suggestion.id);
  };

  const captureLocation = async () => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") return null;

    const current = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const point = {
      latitude: current.coords.latitude,
      longitude: current.coords.longitude,
    };
    setReportPoint(point);
    return point;
  };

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

  const submit = async () => {
    const point = reportPoint ?? (await captureLocation());
    onSubmit({
      roadStatus: status,
      floodingLevel,
      cause,
      location: location.trim(),
      description: description.trim(),
      latitude: point?.latitude,
      longitude: point?.longitude,
      photoUri,
      selectedRoadId: selectedRoadId ?? undefined,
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
      <View>
        <Text style={styles.label}>Location</Text>
        <TextInput
          placeholder="i-type ang barangay (hal. Wawa) o pangalan ng kalsada"
          placeholderTextColor={colors.text.disabled}
          value={location}
          onChangeText={onLocationChange}
          style={styles.input}
        />
        {selectedRoadId ? (
          <Text style={styles.confirmedTag}>
            ✓ Napili: eksaktong kalsada na ito
          </Text>
        ) : suggestions.length > 0 ? (
          <View style={styles.suggestionsBox}>
            {suggestions.map((item) => (
              <Pressable
                key={item.id}
                style={styles.suggestionItem}
                onPress={() => pickSuggestion(item)}
              >
                <Text style={styles.suggestionText}>{item.name}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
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
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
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
