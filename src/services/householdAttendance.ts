export type MemberAttendance = {
  id: string; name: string; relationship: string; status: 'Not Checked In' | 'Checked In' | 'Checked Out';
  centerId: string | null; centerName: string | null; checkedInAt: number | null; checkedOutAt: number | null; requiresReview?: boolean;
  history: { recordId: string; centerId: string; centerName: string; checkedInAt: number | null; checkedOutAt: number | null; active: boolean }[];
};
export type HouseholdAttendance = { id: string; displayId?: string | null; name: string; head: string; barangayId: string | null; totalMembers: number; checkedInCount: number; members: MemberAttendance[] };
