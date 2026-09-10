import { useState } from "react";
import { router } from 'expo-router';
import { SyncStatus } from '@/components/common/SyncStatus';
import { Alert, Pressable, StyleSheet, View } from "react-native";

import { LocalizedText as Text } from "@/components/common/LocalizedText";
import { useLanguage } from "@/contexts/LanguageContext";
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
  const { t } = useLanguage();
  const [mode, setMode] = useState<ReportMode>("flood");
  const [submitting, setSubmitting] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const submitFlood = async (payload: FloodReportInput) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await submitOfficialFloodReport(payload);
      setFormKey((value) => value + 1);
      Alert.alert(
        t("Report saved"),
        t("Saved on this device. It uploads when a connection is available."),
      );
    } catch (error) {
      Alert.alert(
        t("Submit failed"),
        t(error instanceof Error ? error.message : "Unable to submit report."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitRoad = async (payload: RoadReportInput) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await submitOfficialRoadReport(payload);
      setFormKey((value) => value + 1);
      Alert.alert(
        t("Road update saved"),
        t("Saved on this device. It uploads when a connection is available."),
      );
    } catch (error) {
      Alert.alert(
        t("Submit failed"),
        t(error instanceof Error
          ? error.message
          : "Unable to submit road update."),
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
        <SyncStatus />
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
            key={`flood-${formKey}`}
            onBack={() => router.back()}
            onSubmit={submitFlood}
            submitting={submitting}
          />
        ) : (
          <RoadReportForm
            key={`road-${formKey}`}
            onBack={() => router.back()}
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
