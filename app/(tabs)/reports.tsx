import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { LocalizedText as Text } from "@/components/common/LocalizedText";
import { SyncStatus } from "@/components/common/SyncStatus";
import { useAuth } from '@/contexts/AuthContext';
import { useAndroidBack } from '@/hooks/useAndroidBack';
import { AppHeader } from "@/components/layout/AppHeader";
import { FeedCard, type FeedReport } from "@/components/reports/FeedCard";
import { FloodReportForm } from "@/components/reports/FloodReportForm";
import { MyReportCard, type MyReport } from "@/components/reports/MyReportCard";
import {
  ReportTypeCard,
  type ReportType,
} from "@/components/reports/ReportTypeCard";
import {
  ReportsTabSwitcher,
  type ReportsTab,
} from "@/components/reports/ReportsTabSwitcher";
import { RoadReportForm } from "@/components/reports/RoadReportForm";
import { SuccessModal } from "@/components/reports/SuccessModal";
import {
  submitFloodReport,
  submitRoadReport,
  watchMyReports,
  watchReportFeed,
  type FloodReportInput,
  type RoadReportInput,
} from "@/services/reports";
import { colors, fontFamily, spacing, typography } from "@/theme";

export default function ReportsTabScreen() {
  const { user } = useAuth();
  return <ReportsContent key={user?.id ?? 'guest'} />;
}

function ReportsContent() {
  const { user } = useAuth();
  const { tab: tabParameter } = useLocalSearchParams<{ tab?: ReportsTab }>();
  const requestedTab = tabParameter === 'submit' || tabParameter === 'feed' || tabParameter === 'my-reports'
    ? tabParameter : undefined;
  const [tab, setTab] = useState<ReportsTab>(
    requestedTab === "feed" || requestedTab === "my-reports"
      ? requestedTab
      : "submit",
  );
  const [type, setType] = useState<ReportType | null>(null);
  useAndroidBack(() => {
    if (!type) return false;
    setType(null); return true;
  });
  const [successVisible, setSuccessVisible] = useState(false);
  const [feed, setFeed] = useState<FeedReport[]>([]);
  const [myReports, setMyReports] = useState<MyReport[]>([]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [previousRequestedTab, setPreviousRequestedTab] = useState(requestedTab);

  if (previousRequestedTab !== requestedTab) {
    setPreviousRequestedTab(requestedTab);
    if (requestedTab) {
      setTab(requestedTab);
      if (requestedTab !== "submit") setType(null);
    }
  }

  useEffect(() => {
    if (!user?.id) return;
    const unsubscribeFeed = watchReportFeed(setFeed, () =>
      setError("Unable to load report feed."),
    );
    const unsubscribeMine = watchMyReports(setMyReports, () =>
      setError("Unable to load your reports."),
    );
    return () => {
      unsubscribeFeed();
      unsubscribeMine();
    };
  }, [user?.id]);

  const submitReport = async (payload: FloodReportInput | RoadReportInput) => {
    if (submitting) return;
    setError("");
    setSubmitting(true);
    try {
      if (type === "flood")
        await submitFloodReport(payload as FloodReportInput);
      if (type === "road") await submitRoadReport(payload as RoadReportInput);
      setSuccessVisible(true);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to submit report.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const done = () => {
    setSuccessVisible(false);
    setType(null);
  };
  return (
    <View style={styles.screen}>
      <AppHeader />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Reports</Text>
        <ReportsTabSwitcher
          value={tab}
          onChange={(next) => {
            setTab(next);
            if (next !== "submit") setType(null);
          }}
        />
        <SyncStatus />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {tab === "submit" ? (
          <SubmitContent
            type={type}
            onType={setType}
            onSubmit={submitReport}
            submitting={submitting}
          />
        ) : tab === "feed" ? (
          <View style={styles.list}>
            {feed.length > 0 ? (
              feed.map((report) => <FeedCard key={report.id} {...report} />)
            ) : (
              <Text style={styles.empty}>No reports found yet.</Text>
            )}
          </View>
        ) : (
          <View style={styles.list}>
            {myReports.length > 0 ? (
              myReports.map((report) => (
                <MyReportCard key={report.id} {...report} />
              ))
            ) : (
              <Text style={styles.empty}>
                No reports found for this account.
              </Text>
            )}
          </View>
        )}
      </ScrollView>
      <SuccessModal visible={successVisible} onDone={done} />
    </View>
  );
}
function SubmitContent({
  type,
  onType,
  onSubmit,
  submitting,
}: {
  type: ReportType | null;
  onType: (type: ReportType | null) => void;
  onSubmit: (payload: FloodReportInput | RoadReportInput) => void;
  submitting: boolean;
}) {
  if (type === "flood")
    return (
      <FloodReportForm
        onBack={() => onType(null)}
        onSubmit={onSubmit}
        submitting={submitting}
      />
    );
  if (type === "road")
    return (
      <RoadReportForm
        onBack={() => onType(null)}
        onSubmit={onSubmit}
        submitting={submitting}
      />
    );
  return (
    <View style={styles.select}>
      <Text style={styles.prompt}>What are you reporting?</Text>
      <ReportTypeCard type="flood" onPress={() => onType("flood")} />
      <ReportTypeCard type="road" onPress={() => onType("road")} />
    </View>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background.default },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  title: {
    ...typography.styles.screenTitle,
    fontFamily: fontFamily.semibold,
    color: colors.text.primary,
    marginBottom: spacing.sm,
  },
  prompt: {
    ...typography.styles.caption,
    color: colors.text.secondary,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  select: { gap: spacing.sm },
  list: { gap: spacing.md, marginTop: spacing.md },
  empty: {
    ...typography.styles.body,
    color: colors.text.secondary,
    textAlign: "center",
    paddingVertical: spacing.xl,
  },
  error: {
    ...typography.styles.caption,
    color: colors.danger,
    marginBottom: spacing.sm,
  },
});
