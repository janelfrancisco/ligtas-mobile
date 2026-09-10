import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { formatRelativeTime, updateReportStatus, watchReports } from '@/services/reports';

export type OfficialReportType = 'Flooding' | 'Road Obstruction';
export type OfficialReportStatus = 'Pending' | 'Verified' | 'Rejected' | 'Resolved';
export type OfficialReport = {
  id: string;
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
  photoColor?: string;
  photoUrl?: string;
  submittedByOfficial?: boolean;
  verifiedAt?: string;
  verifiedDate?: Date | null;
};

type OfficialReportsContextValue = {
  reports: OfficialReport[];
  verifyReport: (id: string) => Promise<void>;
  rejectReport: (id: string) => Promise<void>;
  pendingCount: number;
  verifiedTodayCount: number;
};

const OfficialReportsContext = createContext<OfficialReportsContextValue | undefined>(undefined);

export function OfficialReportsProvider({ children }: { children: ReactNode }) {
  const { initializing, user } = useAuth();
  const [reports, setReports] = useState<OfficialReport[]>([]);

  useEffect(() => {
    if (initializing) return undefined;

    const canReadOfficialReports = user?.role === 'BARANGAY_OFFICIAL' || user?.role === 'LGU_ADMIN';
    if (!canReadOfficialReports) {
      setReports([]);
      return undefined;
    }

    const unsubscribe = watchReports((items) => {
      setReports(items.map((report) => ({
        id: report.id,
        type: report.type,
        location: report.location,
        barangay: report.barangay,
        barangayId: report.barangayId,
        description: report.description,
        reporter: report.reporter,
        reporterId: report.reporterId,
        priority: report.priority,
        submittedAt: formatRelativeTime(report.createdAt),
        status: report.status,
        condition: report.condition,
        photoUrl: report.photoUrl,
        submittedByOfficial: report.submittedByOfficial,
        verifiedAt: formatRelativeTime(report.verifiedAt ?? report.updatedAt),
        verifiedDate: report.verifiedAt?.toDate?.() ?? null,
      })));
    }, () => {
      console.error('Official reports sync failed: saved data rejected or failed the reports listener.');
      setReports([]);
    }, user?.role === 'LGU_ADMIN' ? null : user?.barangayId ?? '__unassigned__');
    return unsubscribe;
  }, [initializing, user?.id, user?.role, user?.barangayId]);

  const verifyReport = async (id: string) => {
    await updateReportStatus(id, 'Verified');
    setReports((current) => current.map((report) => report.id === id ? { ...report, status: 'Verified', verifiedAt: 'Just now' } : report));
  };
  const rejectReport = async (id: string) => {
    await updateReportStatus(id, 'Rejected');
    setReports((current) => current.map((report) => report.id === id ? { ...report, status: 'Rejected' } : report));
  };
  const scopedReports = useMemo(() => scopeReportsForOfficial(reports, user), [reports, user]);
  const value = useMemo(() => ({
    reports: scopedReports,
    verifyReport,
    rejectReport,
    pendingCount: scopedReports.filter((report) => report.status === 'Pending' && !report.submittedByOfficial).length,
    verifiedTodayCount: scopedReports.filter((report) => report.status === 'Verified' && report.verifiedDate?.toDateString() === new Date().toDateString()).length,
  }), [scopedReports]);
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
