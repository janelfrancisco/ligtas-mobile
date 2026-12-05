import { reportSubmissionLabel } from '@/services/reportOrder';
import { reportResolutionDate } from '@/services/reportPresentation';
import { createContext, ReactNode, useContext, useCallback, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { formatRelativeTime, getPendingReportQueue, type SyncedReport, updateReportStatus, watchReports } from '@/services/reports';

export type OfficialReportType = 'Flooding' | 'Road Obstruction';
export type OfficialReportStatus = 'Pending' | 'Verified' | 'Rejected' | 'Resolved';
export type OfficialReport = {
  id: string;
  displayId?: string;
  type: OfficialReportType;
  location: string;
  barangay: string;
  barangayId?: string | null;
  description: string;
  reporter: string;
  reporterId?: string;
  priority?: string;
  submittedAt: string;
  status: OfficialReportStatus;
  condition: string;
  roadStatus?: string;
  floodingLevel?: string;
  waterLevel?: string;
  photoColor?: string;
  photoUrl?: string;
  submittedByOfficial?: boolean;
  verifiedAt?: string;
  verifiedDate?: Date | null;
  resolutionDate?: string;
  incidentBarangayName?: string | null;
  canReview?: boolean;
  reviewBlockReason?: string | null;
};

type OfficialReportsContextValue = {
  reports: OfficialReport[];
  pendingReports: OfficialReport[];
  pendingLoading: boolean;
  pendingError: boolean;
  refreshPending: () => void;
  feedReports: OfficialReport[];
  ownReports: OfficialReport[];
  loading: boolean;
  error: boolean;
  retry: () => void;
  verifyReport: (id: string) => Promise<void>;
  rejectReport: (id: string) => Promise<void>;
  pendingCount: number;
  verifiedTodayCount: number;
};

const emptyReports: OfficialReport[] = [];
const OfficialReportsContext = createContext<OfficialReportsContextValue | undefined>(undefined);

function toOfficialReport(report: SyncedReport): OfficialReport {
  return {
    id: report.id,
    displayId: report.displayId,
    type: report.type,
    location: report.location,
    barangay: report.barangay,
    barangayId: report.barangayId,
    description: report.description,
    reporter: report.reporter,
    reporterId: report.reporterId,
    priority: report.priority,
    submittedAt: reportSubmissionLabel(report),
    status: report.status,
    condition: report.condition,
    roadStatus: report.roadStatus,
    floodingLevel: report.floodingLevel,
    waterLevel: report.waterLevel,
    photoUrl: report.photoUrl,
    submittedByOfficial: report.submittedByOfficial,
    verifiedAt: formatRelativeTime(report.verifiedAt ?? report.updatedAt),
    resolutionDate: reportResolutionDate(report.resolvedAt),
    verifiedDate: report.verifiedAt?.toDate?.() ?? null,
    incidentBarangayName: report.incidentBarangayName,
    canReview: report.canReview,
    reviewBlockReason: report.reviewBlockReason,
  };
}

export function OfficialReportsProvider({ children }: { children: ReactNode }) {
  const { initializing, user } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [queueVersion, setQueueVersion] = useState(0);
  const refreshPending = useCallback(() => setQueueVersion(version => version + 1), []);
  const [queueState, setQueueState] = useState<{ ownerKey: string; reports: OfficialReport[]; error: boolean } | null>(null);
  const ownerKey = user ? [user.id, user.role, user.barangayId].join(':') : '';
  const canRead = user?.role === 'BARANGAY_OFFICIAL' || user?.role === 'LGU_ADMIN';
  const [snapshotState, setSnapshotState] = useState<{ ownerKey: string; attempt: number; reports: OfficialReport[]; error: boolean } | null>(null);
  const current = canRead && snapshotState?.ownerKey === ownerKey && snapshotState?.attempt === attempt ? snapshotState : null;
  const reports = current?.reports ?? emptyReports;
  const loading = initializing || (canRead && !current);
  const error = current?.error ?? false;

  useEffect(() => {
    if (initializing || !canRead) return undefined;
    const unsubscribe = watchReports((items) => {
      setSnapshotState({ ownerKey, attempt, error: false, reports: items.map(toOfficialReport) });
    }, () => {
      console.error('Official reports sync failed: saved data rejected or failed the reports listener.');
      setSnapshotState({ ownerKey, attempt, error: true, reports: [] });
    }, user?.role === 'LGU_ADMIN' ? null : user?.barangayId ?? '__unassigned__');
    return unsubscribe;
  }, [initializing, canRead, ownerKey, user?.role, user?.barangayId, attempt]);

  useEffect(() => {
    if (initializing || !canRead) return;
    let active = true;
    getPendingReportQueue()
      .then(items => { if (active) setQueueState({ ownerKey, reports: items.map(toOfficialReport), error: false }); })
      .catch(() => { if (active) setQueueState({ ownerKey, reports: [], error: true }); });
    return () => { active = false; };
  }, [initializing, canRead, ownerKey, attempt, queueVersion]);
  const queue = canRead && queueState?.ownerKey === ownerKey ? queueState : null;

  const verifyReport = useCallback(async (id: string) => { await updateReportStatus(id, 'Verified'); refreshPending(); }, [refreshPending]);
  const rejectReport = useCallback(async (id: string) => { await updateReportStatus(id, 'Rejected'); refreshPending(); }, [refreshPending]);
  const scopedReports = useMemo(() => scopeReportsForOfficial(reports, user), [reports, user]);
  const value = useMemo(() => ({
    reports: scopedReports,
    pendingReports: queue?.reports ?? emptyReports,
    pendingLoading: initializing || (canRead && !queue),
    pendingError: queue?.error ?? false,
    refreshPending,
    loading, error, retry: () => setAttempt(value => value + 1),
    ownReports: reports.filter(report => report.reporterId === user?.id),
    feedReports: reports.filter(report => ['Verified','Resolved'].includes(report.status)),
    verifyReport,
    rejectReport,
    pendingCount: queue?.reports.filter(report => report.canReview).length ?? 0,
    verifiedTodayCount: scopedReports.filter((report) => report.status === 'Verified' && report.verifiedDate?.toDateString() === new Date().toDateString()).length,
  }), [scopedReports, reports, queue, initializing, canRead, refreshPending, loading, error, verifyReport, rejectReport, user?.id]);
  return <OfficialReportsContext.Provider value={value}>{children}</OfficialReportsContext.Provider>;
}

export function useOfficialReports() {
  const context = useContext(OfficialReportsContext);
  if (!context) throw new Error('useOfficialReports must be used within OfficialReportsProvider');
  return context;
}

function scopeReportsForOfficial(reports: OfficialReport[], user: ReturnType<typeof useAuth>['user']) {
  if (!user) return [];
  if (user.role === 'LGU_ADMIN') return reports;
  if (user.role !== 'BARANGAY_OFFICIAL') return [];
  if (!user.barangayId) return reports.filter((report) => !report.barangayId);

  const officialBarangay = normalizeBarangay(user.barangayId);
  return reports.filter((report) => (
    normalizeBarangay(report.barangayId) === officialBarangay ||
    normalizeBarangay(report.barangay) === officialBarangay
  ));
}

function normalizeBarangay(value?: string | null) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/^barangay[_\s-]*/, '')
    .replace(/[_\s-]+/g, '')
    .replace(/1st/g, 'first')
    .replace(/2nd/g, 'second');
}
