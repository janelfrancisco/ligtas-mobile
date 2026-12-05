import { RelatedReportGrouping } from '@/components/reports/RelatedReportGrouping';
import { RoadConditions } from '@/components/reports/RoadConditions';
import { OfficialReportBadge } from '@/components/reports/OfficialReportBadge';
import { FeedCard } from '@/components/reports/FeedCard';
import { Ionicons } from "@expo/vector-icons";
import { useCallback, useState } from "react";
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";

import { BaseCard } from "@/components/cards/BaseCard";
import { LocalizedText as Text } from "@/components/common/LocalizedText";
import { BarangayOfficialHeader } from "@/components/layout/BarangayOfficialHeader";
import { ScreenContainer } from "@/components/layout/ScreenContainer";
import {
  OfficialReport,
  useOfficialReports
} from "@/contexts/OfficialReportsContext";
import { colors, fontFamily, radius, spacing, typography } from "@/theme";
import { useLanguage } from '@/contexts/LanguageContext';

type Tab = "verify" | "feed" | "mine";
type FeedFilter = "All" | "Flooding" | "Road Obstruction";

export default function OfficialReports() {
  const { t } = useLanguage();
  const { reports, pendingReports, pendingLoading, pendingError, refreshPending, feedReports, ownReports, retry, verifyReport, rejectReport } = useOfficialReports();
  useFocusEffect(useCallback(() => {
    refreshPending();
    const timer = setInterval(refreshPending, 45_000);
    return () => clearInterval(timer);
  }, [refreshPending]));
  const [tab, setTab] = useState<Tab>("verify");
  const [filter, setFilter] = useState<FeedFilter>("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = [...pendingReports, ...reports, ...feedReports, ...ownReports].find(report => report.id === selectedId) ?? null;
  const setSelected = (report: OfficialReport | null) => setSelectedId(report?.id ?? null);
  const [actionId, setActionId] = useState<string | null>(null);
  const pending = pendingReports;
  const feed = feedReports.filter(
    (report) =>
      report.status === "Verified" &&
      (filter === "All" || report.type === filter),
  );

  const confirm = (report: OfficialReport, action: "verify" | "reject") =>
    Alert.alert(
      t(action === "verify" ? "Verify this report?" : "Reject this report?"),
      undefined,
      [
        { text: t("Cancel"), style: "cancel" },
        {
          text: t(action === "verify" ? "Verify" : "Reject"),
          style: action === "reject" ? "destructive" : "default",
          onPress: async () => {
            setActionId(`${report.id}:${action}`);
            try {
              if (action === "verify") await verifyReport(report.id);
              else await rejectReport(report.id);
              setSelected(null);
            } catch (error) {
              Alert.alert(
                t("Update failed"),
                t(error instanceof Error
                  ? error.message
                  : "Unable to save this report update."),
              );
            } finally {
              setActionId(null);
            }
          },
        },
      ],
    );

  return (
    <ScreenContainer bottomSafeArea={false}
      header={<BarangayOfficialHeader />}
      scrollable
      contentContainerStyle={styles.content}
      backgroundColor={colors.background.default}
    >
      <View style={styles.inner}>
        <View style={styles.headingRow}>
          <Text style={styles.title}>Reports</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Submit report" onPress={() => router.push('/official/submit-report')} style={({ pressed }) => [styles.submitButton, pressed && styles.pressed]}>
            <Text translate={false} style={styles.submitButtonText}>+ {t('Submit')}</Text>
          </Pressable>
        </View>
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
        {tab === "verify" && (pendingLoading || pendingError) ? (
          <View accessibilityLiveRegion="polite" style={styles.empty}>
            <Text style={styles.emptyText}>{pendingLoading ? 'Loading reports…' : 'Unable to sync reports. Check your connection and account access.'}</Text>
            {pendingError ? <Pressable accessibilityRole="button" onPress={retry}><Text style={styles.barangay}>Try again</Text></Pressable> : null}
          </View>
        ) : null}
        {tab === "verify" && !pendingLoading && !pendingError ? (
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
                  onVerify={() => setSelected(report)}
                  onReject={() => confirm(report, "reject")}
                  busy={actionId?.startsWith(`${report.id}:`) ?? false}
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
            {ownReports.map((report) => (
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
        key={selectedId ?? 'closed'}
        report={selected}
        canReview={selected?.canReview === true}
        onGroupingSaved={() => { refreshPending(); setSelected(null); }}
        onClose={() => setSelected(null)}
        onVerify={() => selected && confirm(selected, "verify")}
        onReject={() => selected && confirm(selected, "reject")}
        busy={selected ? actionId?.startsWith(`${selected.id}:`) ?? false : false}
      />
    </ScreenContainer>
  );
}

function ReportPhoto({ uri, large = false }: { uri: string; large?: boolean }) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  return failedUri === uri ? (
    <Ionicons name="image-outline" size={large ? 34 : 22} color="rgba(255,255,255,0.92)" />
  ) : (
    <Image source={{ uri }} style={[styles.thumbnailImage, large && { width: '100%', height: 145 }]} resizeMode="contain"
      accessibilityLabel="Report photo" onError={() => setFailedUri(uri)} />
  );
}

function VerificationCard({
  report,
  onOpen,
  onVerify,
  onReject,
  busy,
}: {
  report: OfficialReport;
  onOpen: () => void;
  onVerify: () => void;
  onReject: () => void;
  busy: boolean;
}) {
  return (
    <BaseCard style={styles.verificationCard}>
      <Pressable accessibilityRole="button" onPress={onOpen}>
        <ReportHeader report={report} />
        <Text style={styles.cardLocation}>{report.location}</Text>
        <Text style={styles.barangay}>Incident barangay: {report.incidentBarangayName ?? 'Unassigned'}</Text>
        {report.reviewBlockReason ? <Text style={styles.cardMeta}>{report.reviewBlockReason}</Text> : null}
        <Text style={styles.cardDescription}>{report.description}</Text>
        <Text style={styles.cardMeta}>
          {report.reporter} • {report.submittedAt}
        </Text>
      </Pressable>
      {report.canReview ? <View style={styles.actionRow}>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={[styles.verifyButton, busy && styles.disabledButton]}
          onPress={onVerify}
        >
          <Ionicons name="checkmark" size={17} color={colors.text.inverse} />
          <Text style={styles.verifyText}>{busy ? "Saving..." : "Review Report"}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          style={[styles.rejectButton, busy && styles.disabledButton]}
          onPress={onReject}
        >
          <Ionicons name="close" size={17} color={colors.danger} />
          <Text style={styles.rejectText}>Reject</Text>
        </Pressable>
      </View> : null}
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
  return <View style={{ marginBottom: 12 }}><FeedCard
    id={report.id}
    submittedByOfficial={report.submittedByOfficial}
    type={report.type}
    location={report.location}
    barangay={report.barangay}
    description={report.description}
    condition={report.condition}
    reporter={report.reporter}
    timestamp={report.submittedAt}
    verification={report.status}
    resolutionDate={report.resolutionDate}
    photoColor={report.photoColor ?? '#CBD5E1'}
    photoUrl={report.photoUrl}
    waterLevel={report.waterLevel}
    onPress={onPress}
  /></View>;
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
      <OfficialReportBadge official={report.submittedByOfficial} />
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
  busy,
  canReview,
  onGroupingSaved,
}: {
  report: OfficialReport | null;
  onClose: () => void;
  onVerify: () => void;
  onReject: () => void;
  busy: boolean;
  canReview: boolean;
  onGroupingSaved: () => void;
}) {
  const [groupingBusy, setGroupingBusy] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const insets = useSafeAreaInsets();
  if (!report) return null;
  return (
    <Modal transparent visible animationType="slide" onRequestClose={() => photoOpen ? setPhotoOpen(false) : onClose()}>
      <View style={styles.modalOverlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close report details" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Report Details</Text>
            <Pressable accessibilityRole="button" onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.text.primary} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View report photo full screen"
              disabled={!report.photoUrl}
              onPress={() => { setPhotoError(false); setPhotoOpen(true); }}
              style={[
                styles.detailImage,
                { backgroundColor: report.photoColor ?? "#CBD5E1" },
              ]}
            >
              {report.photoUrl ? (
                <ReportPhoto uri={report.photoUrl} large />
              ) : (
                <Ionicons
                  name="image-outline"
                  size={34}
                  color="rgba(255,255,255,0.9)"
                />
              )}
              {report.photoUrl ? <View pointerEvents="none" style={styles.expandPhoto}><Ionicons name="expand-outline" size={20} color={colors.text.inverse} /></View> : null}
            </Pressable>
            <ReportHeader report={report} />
            <Text style={styles.detailLocation}>{report.location}</Text>
            <Text style={styles.detailBarangay}>{report.status === 'Pending'
              ? 'Incident barangay: ' + (report.incidentBarangayName ?? 'Unassigned') : report.barangay}</Text>
            {report.status === 'Pending' && report.reviewBlockReason ? <Text style={styles.cardMeta}>{report.reviewBlockReason}</Text> : null}
            <DetailRow label="Description" value={report.description} />
            {report.type === 'Road Obstruction' ? <RoadConditions roadStatus={report.roadStatus} floodingLevel={report.floodingLevel} condition={report.condition} /> : <DetailRow label="Water Level" value={report.condition.replace(/^Water Level: /, '')} />}
            <DetailRow label="Reporter" value={report.reporter} />
            <DetailRow label="Submitted" value={report.submittedAt} />
            <DetailRow label="Status" value={report.status} />
            {report.status === 'Pending' && canReview && !report.submittedByOfficial ? <RelatedReportGrouping reportId={report.id} disabled={busy} onBusyChange={setGroupingBusy} onSaved={onGroupingSaved} /> : null}
          </ScrollView>
          {report.status === "Pending" && canReview ? (
            <View style={styles.detailActions}>
              <Pressable accessibilityRole="button" disabled={busy || groupingBusy} style={[styles.verifyButton, (busy || groupingBusy) && styles.disabledButton]} onPress={onVerify}>
                <Text style={styles.verifyText}>{busy ? "Saving..." : "Verify Report Only"}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={busy || groupingBusy} style={[styles.rejectButton, (busy || groupingBusy) && styles.disabledButton]} onPress={onReject}>
                <Text style={styles.rejectText}>Reject</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
        {photoOpen && report.photoUrl ? <View accessibilityViewIsModal style={[styles.photoViewer, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }]}>
          <View style={styles.photoViewerHeader}><Text style={styles.photoViewerText}>Report photo</Text><Pressable accessibilityRole="button" accessibilityLabel="Close photo" onPress={() => setPhotoOpen(false)} style={styles.photoClose}><Ionicons name="close" size={28} color={colors.text.inverse} /></Pressable></View>
          {photoError ? <Text accessibilityRole="alert" style={styles.photoViewerText}>Photo could not be loaded. Check your connection.</Text> : <Image source={{ uri: report.photoUrl }} resizeMode="contain" style={styles.fullPhoto} accessibilityLabel="Full-size report photo" onError={() => setPhotoError(true)} />}
        </View> : null}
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
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: spacing.md },
  submitButton: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  submitButtonText: { ...typography.styles.button, fontFamily: fontFamily.semibold, color: colors.text.inverse },
  expandPhoto: { position: 'absolute', right: 10, bottom: 10, padding: 8, borderRadius: radius.full, backgroundColor: 'rgba(0,0,0,0.55)' },
  photoViewer: { ...StyleSheet.absoluteFill, backgroundColor: '#000000', paddingHorizontal: spacing.md },
  photoViewerHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  photoViewerText: { ...typography.styles.body, color: colors.text.inverse },
  photoClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  fullPhoto: { flex: 1, width: '100%' },
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: 30 },
  inner: { width: "100%", maxWidth: 560, alignSelf: "center", gap: 12 },
  title: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 23,
    lineHeight: 30,
    color: colors.text.primary,
    flex: 1,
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
    fontSize: 14,
    lineHeight: 20,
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
  disabledButton: { opacity: 0.65 },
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
    height: 108,
    alignSelf: "flex-start",
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbnailImage: { width: 76, height: 108 },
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
    overflow: "hidden",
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
