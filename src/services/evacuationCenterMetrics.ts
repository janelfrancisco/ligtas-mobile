import type { EvacuationCenterStatus } from '@/components/map/EvacuationCenterCard';

export function evacuationCenterStatus(data: { status?: unknown; capacity?: unknown; maxCapacity?: unknown; occupied?: unknown; currentOccupancy?: unknown; occupancyCount?: unknown }): EvacuationCenterStatus {
  const operationalStatus = String(data.status ?? '').trim().toUpperCase();
  if (operationalStatus === 'CLOSED') return 'CLOSED';

  const capacity = Number(data.capacity ?? data.maxCapacity ?? 0);
  const occupied = Number(data.occupied ?? data.currentOccupancy ?? data.occupancyCount ?? 0);
  if (!Number.isFinite(capacity) || capacity <= 0 || !Number.isFinite(occupied) || occupied < 0) {
    return operationalStatus === 'FULL' ? 'FULL' : 'OPEN';
  }
  if (occupied >= capacity) return 'FULL';
  if (occupied / capacity >= 0.8) return 'NEARLY FULL';
  return 'OPEN';
}

export function availableCenterSpace(capacity: unknown, occupied: unknown, closed = false): number {
  if (closed) return 0;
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
