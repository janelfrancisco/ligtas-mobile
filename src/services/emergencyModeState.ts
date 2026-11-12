export type EmergencyModeState = {
  active: boolean;
  revision: number;
  changedAtMillis: number | null;
};

export type EmergencyViewState = {
  uid: string | null;
  mode: EmergencyModeState | null;
  ready: boolean;
  preview: boolean;
};
export type EmergencyViewAction =
  | { type: 'sync'; uid: string; mode: EmergencyModeState | null; ready: boolean }
  | { type: 'select'; uid: string; active: boolean }
  | { type: 'reset'; uid: string };

export const INITIAL_EMERGENCY_VIEW_STATE: EmergencyViewState = {
  uid: null,
  mode: null,
  ready: false,
  preview: false,
};

export function reduceEmergencyViewState(state: EmergencyViewState, action: EmergencyViewAction): EmergencyViewState {
  if (action.type === 'reset') return state.uid === action.uid ? INITIAL_EMERGENCY_VIEW_STATE : state;
  if (action.type === 'select') {
    if (state.uid !== action.uid || !state.ready || state.mode?.active === true) return state;
    return { ...state, preview: action.active };
  }
  const sameSetting = state.uid === action.uid && state.mode?.active === action.mode?.active
    && state.mode?.revision === action.mode?.revision && state.mode?.changedAtMillis === action.mode?.changedAtMillis;
  return { uid: action.uid, mode: action.mode, ready: action.ready, preview: sameSetting && state.preview };
}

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

export function emergencyViewActive(state: EmergencyViewState) {
  return state.mode?.active === true || state.preview;
}
