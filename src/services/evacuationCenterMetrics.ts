import type { EvacuationCenterStatus } from '@/components/map/EvacuationCenterCard';

export function evacuationCenterStatus(data: { status?: unknown; capacity?: unknown; maxCapacity?: unknown; occupied?: unknown; currentOccupancy?: unknown; occupancyCount?: unknown }): EvacuationCenterStatus {
  const operationalStatus = String(data.status ?? '').trim().toUpperCase();
  if (['CLOSED', 'DEACTIVATED'].includes(operationalStatus)) return 'UNAVAILABLE';
  if (['INACTIVE', 'UNAVAILABLE', 'MAINTENANCE', 'UNKNOWN'].includes(operationalStatus)) return 'UNAVAILABLE';

  const capacity = Number(data.capacity ?? data.maxCapacity ?? 0);
  const occupied = Number(data.occupied ?? data.currentOccupancy ?? data.occupancyCount ?? 0);
  if (!Number.isFinite(capacity) || capacity <= 0 || !Number.isFinite(occupied) || occupied < 0) {
    return operationalStatus === 'FULL' ? 'FULL' : 'UNAVAILABLE';
  }
  if (occupied >= capacity) return 'FULL';
  if (!['OPEN', 'FULL', 'NEARLY FULL'].includes(operationalStatus)) return 'UNAVAILABLE';
  if (occupied / capacity >= 0.8) return 'NEARLY FULL';
  return 'OPEN';
}

export function availableCenterSpace(capacity: unknown, occupied: unknown, unavailable = false): number {
  if (unavailable) return 0;
  const total = Number(capacity);
  const current = Number(occupied);
  if (!Number.isFinite(total) || !Number.isFinite(current)) return 0;
  return Math.max(0, total - current);
}

export function centerOccupancyPercentage(capacity: unknown, occupied: unknown): number {
  const total = Number(capacity);
  const current = Number(occupied);
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(current) || current <= 0) return 0;
  return Math.min(100, Math.round(current / total * 100));
}

export function centerStatusLabel(status: EvacuationCenterStatus): string {
  if (status === 'CLOSED' || status === 'UNAVAILABLE') return 'Unavailable';
  return status === 'FULL' ? 'Full' : status;
}

export function centerAvailabilityRank(center: { status: EvacuationCenterStatus }): number {
  if (center.status === 'CLOSED' || center.status === 'UNAVAILABLE') return 2;
  return center.status === 'FULL' ? 1 : 0;
}
