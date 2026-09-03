import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { BarangayOfficialHeader } from "@/components/layout/BarangayOfficialHeader";
import { ScreenContainer } from "@/components/layout/ScreenContainer";
import { FloodReportForm } from "@/components/reports/FloodReportForm";
import { RoadReportForm } from "@/components/reports/RoadReportForm";
import {
  submitOfficialFloodReport,
  submitOfficialRoadReport,
  type FloodReportInput,
  type RoadReportInput,
} from "@/services/reports";
import { colors, fontFamily, radius, spacing, typography } from "@/theme";

type ReportMode = "flood" | "road";

export default function OfficialSubmitReport() {
  const [mode, setMode] = useState<ReportMode>("flood");
  const [submitting, setSubmitting] = useState(false);

  const submitFlood = async (payload: FloodReportInput) => {
    setSubmitting(true);
    try {
      await submitOfficialFloodReport(payload);
      Alert.alert(
        "Report submitted",
        "The flood report was saved as verified.",
      );
    } catch (error) {
      Alert.alert(
        "Submit failed",
        error instanceof Error ? error.message : "Unable to submit report.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitRoad = async (payload: RoadReportInput) => {
    setSubmitting(true);
    try {
      await submitOfficialRoadReport(payload);
      Alert.alert(
        "Road update submitted",
        "The road condition was saved and synced to the map.",
      );
    } catch (error) {
      Alert.alert(
        "Submit failed",
        error instanceof Error
          ? error.message
          : "Unable to submit road update.",
      );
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
        <Text style={styles.title}>Submit Official Report</Text>
        <Text style={styles.subtitle}>
          Create verified flood reports or road passability updates for LGU
          monitoring.
        </Text>

        <View style={styles.segment}>
          <ModeButton
            label="Flood Report"
            active={mode === "flood"}
            onPress={() => setMode("flood")}
          />
          <ModeButton
            label="Road Update"
            active={mode === "road"}
            onPress={() => setMode("road")}
          />
        </View>

        {mode === "flood" ? (
          <FloodReportForm
            onBack={() => undefined}
            onSubmit={submitFlood}
            submitting={submitting}
          />
        ) : (
          <RoadReportForm
            onBack={() => undefined}
            onSubmit={submitRoad}
            submitting={submitting}
          />
        )}
      </View>
    </ScreenContainer>
  );
}

function ModeButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      style={[styles.modeButton, active && styles.modeButtonActive]}
      onPress={onPress}
    >
      <Text style={[styles.modeText, active && styles.modeTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 18,
    paddingTop: spacing.md,
    paddingBottom: 116,
  },
  inner: { width: "100%", maxWidth: 560, alignSelf: "center" },
  title: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 24,
    lineHeight: 31,
    color: colors.text.primary,
  },
  subtitle: {
    ...typography.styles.body,
    fontSize: 14,
    lineHeight: 21,
    color: colors.text.secondary,
    marginTop: 5,
    marginBottom: 16,
  },
  segment: {
    flexDirection: "row",
    borderRadius: radius.md,
    padding: 4,
    backgroundColor: colors.surface.elevated,
  },
  modeButton: {
    flex: 1,
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    paddingHorizontal: 8,
  },
  modeButtonActive: {
    backgroundColor: colors.background.default,
    shadowColor: "#0F172A",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 1,
  },
  modeText: {
    ...typography.styles.button,
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.text.secondary,
  },
  modeTextActive: { fontFamily: fontFamily.semibold, color: colors.primary },
});
