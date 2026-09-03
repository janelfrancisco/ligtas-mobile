import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { BaseCard } from "@/components/cards/BaseCard";
import { BarangayOfficialHeader } from "@/components/layout/BarangayOfficialHeader";
import { ScreenContainer } from "@/components/layout/ScreenContainer";
import {
  OfficialReport,
  useOfficialReports
} from "@/contexts/OfficialReportsContext";
import { colors, fontFamily, radius, spacing, typography } from "@/theme";

type Tab = "verify" | "feed" | "mine";
type FeedFilter = "All" | "Flooding" | "Road Obstruction";

export default function OfficialReports() {
  const { reports, verifyReport, rejectReport } = useOfficialReports();
  const [tab, setTab] = useState<Tab>("verify");
  const [filter, setFilter] = useState<FeedFilter>("All");
  const [selected, setSelected] = useState<OfficialReport | null>(null);
  const pending = reports.filter(
    (report) => report.status === "Pending" && !report.submittedByOfficial,
  );
  const feed = reports.filter(
    (report) =>
      report.status === "Verified" &&
      (filter === "All" || report.type === filter),
  );
  const mine = reports.filter((report) => report.submittedByOfficial);
  const confirm = (report: OfficialReport, action: "verify" | "reject") =>
    Alert.alert(
      action === "verify" ? "Verify this report?" : "Reject this report?",
      undefined,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: action === "verify" ? "Verify" : "Reject",
          style: action === "reject" ? "destructive" : "default",
          onPress: () => {
            action === "verify"
              ? verifyReport(report.id)
              : rejectReport(report.id);
            setSelected(null);
          },
        },
      ],
    );

  return (
    <ScreenContainer
      header={<BarangayOfficialHeader />}
      scrollable
      contentContainerStyle={styles.content}
      backgroundColor={colors.background.default}
    >
      <View style={styles.inner}>
        <Text style={styles.title}>Reports</Text>
        <View style={styles.tabs}>
          {(
            [
              ["verify", "To Verify"],
              ["feed", "Feed"],
              ["mine", "My Reports"],
            ] as [Tab, string][]
          ).map(([value, label]) => (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === value }}
              style={[styles.tab, tab === value && styles.tabActive]}
              onPress={() => setTab(value)}
            >
              <Text
                style={[styles.tabText, tab === value && styles.tabTextActive]}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
        {tab === "verify" ? (
          <>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Verification Queue</Text>
              <View style={styles.newBadge}>
                <Text style={styles.newBadgeText}>New Report</Text>
              </View>
            </View>
            {pending.length ? (
              pending.map((report) => (
                <VerificationCard
                  key={report.id}
                  report={report}
                  onOpen={() => setSelected(report)}
                  onVerify={() => confirm(report, "verify")}
                  onReject={() => confirm(report, "reject")}
                />
              ))
            ) : (
              <EmptyState text="No reports waiting for verification." />
            )}
          </>
        ) : null}
        {tab === "feed" ? (
          <>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Verified Reports</Text>
              <Text style={styles.allBarangays}>All Balagtas</Text>
            </View>
            <View style={styles.filters}>
              {(["All", "Flooding", "Road Obstruction"] as FeedFilter[]).map(
                (item) => (
                  <Pressable
                    key={item}
                    style={[
                      styles.filter,
                      filter === item && styles.filterActive,
                    ]}
                    onPress={() => setFilter(item)}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        filter === item && styles.filterTextActive,
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                ),
              )}
            </View>
            {feed.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                onPress={() => setSelected(report)}
              />
            ))}
          </>
        ) : null}
        {tab === "mine" ? (
          <>
            <Text style={styles.sectionTitle}>My Reports</Text>
            {mine.map((report) => (
              <ReportCard
                key={report.id}
                report={report}
                onPress={() => setSelected(report)}
              />
            ))}
          </>
        ) : null}
      </View>
      <ReportDetails
        report={selected}
        onClose={() => setSelected(null)}
        onVerify={() => selected && confirm(selected, "verify")}
        onReject={() => selected && confirm(selected, "reject")}
      />
    </ScreenContainer>
  );
}

function VerificationCard({
  report,
  onOpen,
  onVerify,
  onReject,
}: {
  report: OfficialReport;
  onOpen: () => void;
  onVerify: () => void;
  onReject: () => void;
}) {
  return (
    <BaseCard style={styles.verificationCard}>
      <Pressable accessibilityRole="button" onPress={onOpen}>
        <ReportHeader report={report} />
        <Text style={styles.cardLocation}>{report.location}</Text>
        <Text style={styles.cardDescription}>{report.description}</Text>
        <Text style={styles.cardMeta}>
          {report.reporter} • {report.submittedAt}
        </Text>
      </Pressable>
      <View style={styles.actionRow}>
        <Pressable
          accessibilityRole="button"
          style={styles.verifyButton}
          onPress={onVerify}
        >
          <Ionicons name="checkmark" size={17} color={colors.text.inverse} />
          <Text style={styles.verifyText}>Verify</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={styles.rejectButton}
          onPress={onReject}
        >
          <Ionicons name="close" size={17} color={colors.danger} />
          <Text style={styles.rejectText}>Reject</Text>
        </Pressable>
      </View>
    </BaseCard>
  );
}

function ReportCard({
  report,
  onPress,
}: {
  report: OfficialReport;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [styles.feedCard, pressed && styles.pressed]}
      onPress={onPress}
    >
      <View
        style={[
          styles.thumbnail,
          { backgroundColor: report.photoColor ?? "#CBD5E1" },
        ]}
      >
        <Ionicons
          name="image-outline"
          size={22}
          color="rgba(255,255,255,0.92)"
        />
      </View>
      <View style={styles.feedCopy}>
        <ReportHeader report={report} />
        <Text style={styles.cardLocation}>{report.location}</Text>
        <Text style={styles.barangay}>{report.barangay}</Text>
        <Text style={styles.condition}>{report.condition}</Text>
        <Text style={styles.cardMeta}>
          {report.status === "Verified"
            ? `Verified • ${report.verifiedAt}`
            : `${report.status} • ${report.submittedAt}`}
        </Text>
      </View>
    </Pressable>
  );
}

function ReportHeader({ report }: { report: OfficialReport }) {
  const road = report.type === "Road Obstruction";
  return (
    <View style={styles.reportHeader}>
      <View
        style={[
          styles.typeBadge,
          { backgroundColor: road ? "#FFF1DF" : "#EAF3FF" },
        ]}
      >
        <Ionicons
          name={road ? "trail-sign-outline" : "water-outline"}
          size={13}
          color={road ? "#C2410C" : colors.primary}
        />
        <Text
          style={[
            styles.typeText,
            { color: road ? "#C2410C" : colors.primary },
          ]}
        >
          {report.type.toUpperCase()}
        </Text>
      </View>
      {report.status !== "Pending" ? (
        <StatusBadge status={report.status} />
      ) : null}
    </View>
  );
}
function StatusBadge({ status }: { status: OfficialReport["status"] }) {
  const rejected = status === "Rejected";
  return (
    <View
      style={[
        styles.statusBadge,
        { backgroundColor: rejected ? "#FEE2E2" : "#DCFCE7" },
      ]}
    >
      <Text
        style={[styles.statusText, { color: rejected ? "#B91C1C" : "#15803D" }]}
      >
        {status}
      </Text>
    </View>
  );
}
function EmptyState({ text }: { text: string }) {
  return (
    <BaseCard style={styles.empty}>
      <Ionicons
        name="checkmark-circle-outline"
        size={30}
        color={colors.success}
      />
      <Text style={styles.emptyText}>{text}</Text>
    </BaseCard>
  );
}

function ReportDetails({
  report,
  onClose,
  onVerify,
  onReject,
}: {
  report: OfficialReport | null;
  onClose: () => void;
  onVerify: () => void;
  onReject: () => void;
}) {
  if (!report) return null;
  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Report Details</Text>
            <Pressable accessibilityRole="button" onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.text.primary} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View
              style={[
                styles.detailImage,
                { backgroundColor: report.photoColor ?? "#CBD5E1" },
              ]}
            >
              <Ionicons
                name="image-outline"
                size={34}
                color="rgba(255,255,255,0.9)"
              />
            </View>
            <ReportHeader report={report} />
            <Text style={styles.detailLocation}>{report.location}</Text>
            <Text style={styles.detailBarangay}>{report.barangay}</Text>
            <DetailRow label="Description" value={report.description} />
            <DetailRow
              label={report.type === "Flooding" ? "Water Level" : "Road Status"}
              value={report.condition.replace(
                /^(Water Level|Road Status): /,
                "",
              )}
            />
            <DetailRow label="Reporter" value={report.reporter} />
            <DetailRow label="Submitted" value={report.submittedAt} />
            <DetailRow label="Status" value={report.status} />
          </ScrollView>
          {report.status === "Pending" && !report.submittedByOfficial ? (
            <View style={styles.detailActions}>
              <Pressable style={styles.verifyButton} onPress={onVerify}>
                <Text style={styles.verifyText}>Verify</Text>
              </Pressable>
              <Pressable style={styles.rejectButton} onPress={onReject}>
                <Text style={styles.rejectText}>Reject</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: 30 },
  inner: { width: "100%", maxWidth: 560, alignSelf: "center" },
  title: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 23,
    lineHeight: 30,
    color: colors.text.primary,
    marginBottom: spacing.md,
  },
  tabs: {
    flexDirection: "row",
    borderRadius: radius.md,
    padding: 4,
    backgroundColor: colors.surface.elevated,
  },
  tab: {
    flex: 1,
    minHeight: 39,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: radius.sm,
    paddingHorizontal: 3,
  },
  tabActive: {
    backgroundColor: colors.background.default,
    shadowColor: "#0F172A",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 1,
  },
  tabText: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 17,
    color: colors.text.secondary,
    textAlign: "center",
  },
  tabTextActive: { fontFamily: fontFamily.semibold, color: colors.primary },
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 22,
    marginBottom: 10,
  },
  sectionTitle: {
    ...typography.styles.body,
    fontFamily: fontFamily.semibold,
    fontSize: 17,
    lineHeight: 23,
    color: colors.text.primary,
    marginTop: 22,
    marginBottom: 10,
  },
  newBadge: {
    borderRadius: radius.full,
    backgroundColor: "#EAF3FF",
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  newBadgeText: {
    ...typography.styles.caption,
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    lineHeight: 14,
    color: colors.primary,
  },
  allBarangays: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.secondary,
  },
  verificationCard: { marginBottom: 11, padding: spacing.md },
  reportHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  typeBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  typeText: {
    ...typography.styles.caption,
    fontFamily: fontFamily.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.25,
  },
  statusBadge: {
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusText: {
    ...typography.styles.caption,
    fontFamily: fontFamily.semibold,
    fontSize: 10,
    lineHeight: 14,
  },
  cardLocation: {
    ...typography.styles.body,
    fontFamily: fontFamily.semibold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text.primary,
    marginTop: 9,
  },
  cardDescription: {
    ...typography.styles.body,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text.secondary,
    marginTop: 4,
  },
  cardMeta: {
    ...typography.styles.caption,
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.secondary,
    marginTop: 8,
  },
  actionRow: { flexDirection: "row", gap: 9, marginTop: 13 },
  verifyButton: {
    flex: 1,
    minHeight: 39,
    borderRadius: radius.md,
    backgroundColor: colors.success,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  verifyText: {
    ...typography.styles.button,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.inverse,
  },
  rejectButton: {
    flex: 1,
    minHeight: 39,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "#FCA5A5",
    backgroundColor: "#FEF2F2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  rejectText: {
    ...typography.styles.button,
    fontSize: 13,
    lineHeight: 18,
    color: colors.danger,
  },
  filters: { flexDirection: "row", gap: 7, marginBottom: 11 },
  filter: {
    borderRadius: radius.full,
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: colors.surface.elevated,
  },
  filterActive: { backgroundColor: "#EAF3FF" },
  filterText: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.secondary,
  },
  filterTextActive: { color: colors.primary, fontFamily: fontFamily.semibold },
  feedCard: {
    flexDirection: "row",
    gap: 10,
    borderRadius: radius.lg,
    padding: spacing.sm,
    backgroundColor: colors.surface.default,
    marginBottom: 10,
    shadowColor: "#0F172A",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  thumbnail: {
    width: 76,
    minHeight: 108,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  feedCopy: { flex: 1 },
  barangay: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.primary,
    marginTop: 2,
  },
  condition: {
    ...typography.styles.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.secondary,
    marginTop: 6,
  },
  pressed: { opacity: 0.76 },
  empty: { alignItems: "center", paddingVertical: 28 },
  emptyText: {
    ...typography.styles.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text.secondary,
    marginTop: 9,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15,23,42,0.5)",
  },
  modal: {
    maxHeight: "88%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.background.default,
    padding: spacing.lg,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  modalTitle: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 21,
    lineHeight: 28,
    color: colors.text.primary,
  },
  detailImage: {
    height: 145,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  detailLocation: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 21,
    lineHeight: 28,
    color: colors.text.primary,
    marginTop: 10,
  },
  detailBarangay: {
    ...typography.styles.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.primary,
    marginTop: 2,
  },
  detailRow: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.default,
  },
  detailLabel: {
    ...typography.styles.caption,
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.secondary,
  },
  detailValue: {
    ...typography.styles.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.text.primary,
    marginTop: 3,
  },
  detailActions: { flexDirection: "row", gap: 9, marginTop: spacing.md },
});
