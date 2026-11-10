export type EmergencyModeState = {
  active: boolean;
  revision: number;
  changedAtMillis: number | null;
};

function timestampMillis(value: unknown): number | null {
  if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.getTime() : null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (!value || typeof value !== 'object') return null;

  const timestamp = value as {
    toMillis?: () => number;
    toDate?: () => Date;
    seconds?: number;
    nanoseconds?: number;
    _seconds?: number;
    _nanoseconds?: number;
  };
  try {
    if (typeof timestamp.toMillis === 'function') {
      const millis = timestamp.toMillis();
      return Number.isFinite(millis) ? millis : null;
    }
    if (typeof timestamp.toDate === 'function') return timestampMillis(timestamp.toDate());
  } catch {
    return null;
  }
  const seconds = timestamp.seconds ?? timestamp._seconds;
  const nanoseconds = timestamp.nanoseconds ?? timestamp._nanoseconds ?? 0;
  if (typeof seconds === 'number' && Number.isFinite(seconds)
    && typeof nanoseconds === 'number' && Number.isFinite(nanoseconds)) {
    return seconds * 1000 + nanoseconds / 1_000_000;
  }
  return null;
}

export function normalizeEmergencyMode(value: unknown): EmergencyModeState {
  const data = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const revision = data.revision;
  return {
    active: data.active === true,
    revision: Number.isSafeInteger(revision) && (revision as number) >= 0 ? revision as number : 0,
    changedAtMillis: timestampMillis(data.changedAt ?? data.changedAtMillis),
  };
}

export function shouldApplyEmergencyMode(
  candidate: EmergencyModeState,
  current: EmergencyModeState | null,
  fromCache: boolean,
): boolean {
  if (!current || !fromCache) return true;
  if (candidate.revision !== current.revision) return candidate.revision > current.revision;
  if (candidate.changedAtMillis !== null && current.changedAtMillis !== null
    && candidate.changedAtMillis !== current.changedAtMillis) {
    return candidate.changedAtMillis > current.changedAtMillis;
  }
  return candidate.active === current.active;
}

export function shouldRefreshEmergencyModeOnForeground(
  previousState: string,
  nextState: string,
  lastServerSyncAt: number,
  now: number,
  minIntervalMs: number,
): boolean {
  return previousState !== 'active' && nextState === 'active' && now - lastServerSyncAt >= minIntervalMs;
}

/** Personal navigation preference never changes the official emergency setting. */
export function emergencyViewActive(officialActive: boolean | null, personalChoice: boolean | null) {
  return personalChoice ?? officialActive === true;
}
