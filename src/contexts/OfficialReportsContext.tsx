import { createContext, ReactNode, useContext, useMemo, useState } from 'react';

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

const initialReports: OfficialReport[] = [
  { id: 'st-cristo', type: 'Flooding', location: 'St. Cristo Bridge', barangay: 'Barangay San Roque', description: 'Matataas na ang tubig sa gilid ng tulay. Delikado na po.', reporter: 'Juan D.', submittedAt: '2m ago', status: 'Pending', condition: 'Water Level: Knee Deep', photoColor: '#60A5FA' },
  { id: 'san-vicente', type: 'Road Obstruction', location: 'San Vicente Road', barangay: 'Barangay San Vicente', description: 'May bumagsak na sanga at hirap nang madaanan ang kalsada.', reporter: 'Maria S.', submittedAt: '8m ago', status: 'Pending', condition: 'Road Status: Partially Passable', photoColor: '#FB923C' },
  { id: 'macarthur', type: 'Flooding', location: 'MacArthur Highway', barangay: 'Barangay Longos', description: 'Tumataas ang tubig sa gilid ng highway.', reporter: 'Pedro L.', submittedAt: '14m ago', status: 'Verified', condition: 'Water Level: Knee Deep', photoColor: '#3B82F6', verifiedAt: '10 min ago' },
  { id: 'san-vicente-verified', type: 'Road Obstruction', location: 'San Vicente Road', barangay: 'Barangay San Vicente', description: 'May harang sa daan dahil sa mga debris.', reporter: 'Ana R.', submittedAt: '30m ago', status: 'Verified', condition: 'Road Status: Not Passable', photoColor: '#F97316', verifiedAt: '25 min ago' },
  { id: 'panginay', type: 'Flooding', location: 'Panginay River Bank', barangay: 'Barangay Panginay', description: 'Umaapaw na ang tubig malapit sa river bank.', reporter: 'Jose C.', submittedAt: '1 hr ago', status: 'Verified', condition: 'Water Level: Waist Deep', photoColor: '#1D4ED8', verifiedAt: '1 hr ago' },
  { id: 'official-san-roque', type: 'Flooding', location: 'Barangay San Roque', barangay: 'Barangay San Roque', description: 'Floodwater observed near the covered court.', reporter: 'Juan (Official)', submittedAt: '2 hrs ago', status: 'Verified', condition: 'Water Level: Waist Deep', photoColor: '#2563EB', submittedByOfficial: true, verifiedAt: '2 hrs ago' },
  { id: 'official-plaza', type: 'Road Obstruction', location: 'Municipal Plaza Road', barangay: 'Barangay San Roque', description: 'Fallen branches reported along the roadside.', reporter: 'Juan (Official)', submittedAt: 'Yesterday', status: 'Pending', condition: 'Road Status: Partially Passable', submittedByOfficial: true },
];

type OfficialReportsContextValue = {
  reports: OfficialReport[];
  verifyReport: (id: string) => void;
  rejectReport: (id: string) => void;
  pendingCount: number;
  verifiedTodayCount: number;
};

const OfficialReportsContext = createContext<OfficialReportsContextValue | undefined>(undefined);

export function OfficialReportsProvider({ children }: { children: ReactNode }) {
  const [reports, setReports] = useState(initialReports);
  const verifyReport = (id: string) => setReports((current) => current.map((report) => report.id === id ? { ...report, status: 'Verified', verifiedAt: 'Just now' } : report));
  const rejectReport = (id: string) => setReports((current) => current.map((report) => report.id === id ? { ...report, status: 'Rejected' } : report));
  const value = useMemo(() => ({ reports, verifyReport, rejectReport, pendingCount: reports.filter((report) => report.status === 'Pending' && !report.submittedByOfficial).length, verifiedTodayCount: reports.filter((report) => report.status === 'Verified' && report.verifiedAt !== '1 hr ago' && report.verifiedAt !== '2 hrs ago').length }), [reports]);
  return <OfficialReportsContext.Provider value={value}>{children}</OfficialReportsContext.Provider>;
}

export function useOfficialReports() {
  const context = useContext(OfficialReportsContext);
  if (!context) throw new Error('useOfficialReports must be used within OfficialReportsProvider');
  return context;
}
