import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';

import { formatRelativeTime, updateReportStatus, watchReports } from '@/services/reports';

export type OfficialReportType = 'Flooding' | 'Road Obstruction';
export type OfficialReportStatus = 'Pending' | 'Verified' | 'Rejected';
export type OfficialReport = {
  id: string;
  type: OfficialReportType;
  location: string;
  barangay: string;
  description: string;
  reporter: string;
  submittedAt: string;
  status: OfficialReportStatus;
  condition: string;
  photoColor?: string;
  submittedByOfficial?: boolean;
  verifiedAt?: string;
};

type OfficialReportsContextValue = {
  reports: OfficialReport[];
  verifyReport: (id: string) => void;
  rejectReport: (id: string) => void;
  pendingCount: number;
  verifiedTodayCount: number;
};

const OfficialReportsContext = createContext<OfficialReportsContextValue | undefined>(undefined);

export function OfficialReportsProvider({ children }: { children: ReactNode }) {
  const [reports, setReports] = useState<OfficialReport[]>([]);

  useEffect(() => {
    const unsubscribe = watchReports((items) => {
      setReports(items.map((report) => ({
        id: report.id,
        type: report.type,
        location: report.location,
        barangay: report.barangay,
        description: report.description,
        reporter: report.reporter,
        submittedAt: formatRelativeTime(report.createdAt),
        status: report.status === 'Resolved' ? 'Verified' : report.status,
        condition: report.condition,
        submittedByOfficial: report.submittedByOfficial,
        verifiedAt: formatRelativeTime(report.verifiedAt ?? report.updatedAt),
      })));
    });
    return unsubscribe;
  }, []);

  const verifyReport = (id: string) => {
    setReports((current) => current.map((report) => report.id === id ? { ...report, status: 'Verified', verifiedAt: 'Just now' } : report));
    updateReportStatus(id, 'Verified').catch(() => undefined);
  };
  const rejectReport = (id: string) => {
    setReports((current) => current.map((report) => report.id === id ? { ...report, status: 'Rejected' } : report));
    updateReportStatus(id, 'Rejected').catch(() => undefined);
  };
  const value = useMemo(() => ({ reports, verifyReport, rejectReport, pendingCount: reports.filter((report) => report.status === 'Pending' && !report.submittedByOfficial).length, verifiedTodayCount: reports.filter((report) => report.status === 'Verified' && report.verifiedAt !== '1 hr ago' && report.verifiedAt !== '2 hrs ago').length }), [reports]);
  return <OfficialReportsContext.Provider value={value}>{children}</OfficialReportsContext.Provider>;
}

export function useOfficialReports() {
  const context = useContext(OfficialReportsContext);
  if (!context) throw new Error('useOfficialReports must be used within OfficialReportsProvider');
  return context;
}
