export type ReviewStatus = 'Pending' | 'Verified' | 'Rejected' | 'Resolved';

export function assertBarangayReportReviewer(profile: { role: string; barangayId?: string | null }, report?: Record<string, any>) {
  if (profile.role !== 'BARANGAY_OFFICIAL' || !profile.barangayId) throw new Error('Only the assigned Barangay Official can review resident reports.');
  if (report && report.barangayId !== profile.barangayId) throw new Error('This report belongs to another barangay.');
}

// Timestamp injection keeps this logic testable without making Firebase writes.
export function buildReportReview(report: Record<string, any>, status: ReviewStatus, official: { id: string; name: string }, timestamp: unknown): Record<string, any> | null {
  if (report.status === status && report.verification === status) return null;
  const known = ['pending','verified','approved','rejected','denied','resolved'].includes(String(report.status).toLowerCase()) ? report.status : report.verification;
  const previous = String(known ?? '').toLowerCase();
  if (status === 'Resolved' && previous === 'resolved') return null;
  if (status === 'Resolved' && !['verified','approved'].includes(previous)) throw new Error('Verify the report before marking it resolved.');
  const values: Record<string, any> = { status, verification: status, reviewedBy: official.id, reviewedByName: official.name, updatedAt: timestamp };
  if (status === 'Resolved') {
    // Preserve the earlier reviewedAt/verifiedAt fields in the document.
    values.resolvedAt = timestamp;
  } else {
    values.reviewedAt = status === 'Pending' ? null : timestamp;
    values.verifiedAt = status === 'Verified' ? timestamp : null;
    values.verifiedBy = status === 'Verified' ? official.id : null;
    values.verifiedByName = status === 'Verified' ? official.name : null;
    if ('resolvedAt' in report) values.resolvedAt = null;
  }
  return values;
}
