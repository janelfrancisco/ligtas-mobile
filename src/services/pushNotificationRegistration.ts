export type PushFailureStage =
  | 'authentication'
  | 'environment'
  | 'device'
  | 'configuration'
  | 'notification-module'
  | 'channel'
  | 'permission'
  | 'account-ownership'
  | 'account-changed'
  | 'owner-storage'
  | 'native-token'
  | 'expo-token'
  | 'firestore-read'
  | 'firestore-write'
  | 'firestore-delete'
  | 'unexpected';

const messages: Record<PushFailureStage, string> = {
  authentication: 'Please sign in before enabling push notifications.',
  environment: 'Push notifications require the installed LigTAS app. The notification inbox is still available.',
  device: 'Push notifications require a physical phone.',
  configuration: 'Push setup is missing its Expo project configuration. Update the app build or contact support.',
  'notification-module': 'The notification service could not start. Restart or update the app, then try again.',
  channel: 'Android could not prepare the notification channel. Check LigTAS notification settings and try again.',
  permission: 'Notification permission is off. Allow notifications for LigTAS in Android Settings, then try again.',
  'account-ownership': 'This phone is still registered to another LigTAS account. Sign in to that account and turn push notifications off before enabling them here.',
  'account-changed': 'Your account changed during push setup. Please try again.',
  'owner-storage': 'The app could not read or save this phone’s notification account link. Check device storage and try again.',
  'native-token': 'Android could not get an FCM device token. Check Google Play services and this app build’s Firebase configuration.',
  'expo-token': 'Expo could not register this device token. Check internet access and the Expo project’s push configuration.',
  'firestore-read': 'LigTAS could not check this phone’s registration in Firestore. Check your connection and try again.',
  'firestore-write': 'LigTAS could not save this phone’s registration in Firestore. Check your connection and account access.',
  'firestore-delete': 'LigTAS could not remove this phone’s registration. Check your connection and try again.',
  unexpected: 'LigTAS could not update push notifications. Check your connection and try again.',
};

const firestoreCodes = new Set([
  'aborted', 'already-exists', 'cancelled', 'data-loss', 'deadline-exceeded', 'failed-precondition',
  'internal', 'invalid-argument', 'not-found', 'out-of-range', 'permission-denied',
  'resource-exhausted', 'unauthenticated', 'unavailable', 'unimplemented', 'unknown',
]);
const internalCodes = new Set([
  'account-changed', 'expo-go', 'missing-expo-token', 'missing-project-id', 'no-auth',
  'not-physical-device', 'permission-not-granted', 'previous-account-registration', 'web',
  'E_REGISTRATION_FAILED',
]);

function safeCode(value: unknown): string {
  if (typeof value !== 'string') return 'unknown';
  const code = value.trim();
  if (firestoreCodes.has(code) || internalCodes.has(code)) return code;
  // Native notification modules use stable ERR_NOTIFICATIONS_* identifiers. Never
  // include arbitrary native error text, which can contain token or credential data.
  if (/^ERR_NOTIFICATIONS_[A-Z0-9_]{1,48}$/.test(code)) return code;
  if (code === 'ERR_NETWORK' || code === 'ERR_INTERNET_DISCONNECTED' || code === 'E_MISSING_GOOGLE_SERVICES_JSON') return code;
  return 'unknown';
}

function errorCode(error: unknown): unknown {
  if (!error || typeof error !== 'object') return undefined;
  return 'code' in error ? error.code : undefined;
}

function errorMessage(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const message = (error as { message?: unknown }).message;
  return typeof message === 'string' ? message : undefined;
}

function safeNativeDetail(message: string | undefined): string | undefined {
  if (!message) return undefined;

  let detail = message.trim();
  if (/^Unable to get Firebase Messaging instance\./i.test(detail)) {
    const causeSeparator = detail.lastIndexOf(' : ');
    if (causeSeparator >= 0) detail = detail.slice(causeSeparator + 3);
  } else {
    detail = detail.replace(/^Fetching the token failed\.?\s*:?\s*/i, '');
  }

  detail = detail
    .replace(/\b(?:ExponentPushToken|ExpoPushToken)\[[^\]\r\n]*\]/gi, '[redacted-push-token]')
    .replace(/\b((?:FCM|Firebase|Expo|push|device|registration)\s+token)\s*[:=]?\s+([A-Za-z0-9:_+-]{16,})/gi, '$1 [redacted]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[redacted-api-key]')
    .replace(/\bBearer\s+[^\s,;]+/gi, 'Bearer [redacted-token]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, '[redacted-token]')
    .replace(
      /(["']?(?:(?:access|refresh|id|device|push|registration|auth|installation|fis)[_ -]?token|token|api[_ -]?key|client[_ -]?secret|secret|password|credential|private[_ -]?key|authorization)["']?\s*[:=]\s*)(?:Bearer\s+(?:\[[^\]]*\]|[^\s,;}\]]+)|\[[^\]]*\]|"[^"]*"|'[^']*'|[^\s,;}\]]+)/gi,
      '$1[redacted]',
    )
    .replace(/https?:\/\/\S+/gi, '[redacted URL]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted email]')
    .replace(/[A-Za-z0-9:_+-]{80,}/g, '[redacted-long-value]')
    .replace(/[\u0000-\u001F\u007F]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!detail) return undefined;
  if (detail.length <= 120) return detail;
  const cutoff = detail.lastIndexOf(' ', 119);
  return `${detail.slice(0, cutoff > 0 ? cutoff : 120).trimEnd()}…`;
}

type NativePushReason = 'FIS_AUTH_ERROR' | 'SERVICE_NOT_AVAILABLE' | 'FIREBASE_CONFIG';
function nativeReason(message?: string): NativePushReason | undefined {
  if (!message) return undefined;
  return /\bFIS_AUTH_ERROR\b/.test(message) ? 'FIS_AUTH_ERROR'
    : /\bSERVICE_NOT_AVAILABLE\b/.test(message) ? 'SERVICE_NOT_AVAILABLE'
      : /FirebaseApp is not initialized|API key not valid|BAD CONFIG/i.test(message) ? 'FIREBASE_CONFIG' : undefined;
}

export class PushNotificationError extends Error {
  readonly stage: PushFailureStage;
  readonly diagnosticCode: string;
  readonly nativeDetail?: string;
  readonly nativeReason?: NativePushReason;

  constructor(stage: PushFailureStage, code: unknown = 'unknown', nativeDetail?: string, reason?: NativePushReason) {
    const diagnosticCode = safeCode(code);
    super(`${messages[stage]} [PUSH:${stage}:${diagnosticCode}]`);
    this.name = 'PushNotificationError';
    this.stage = stage;
    this.diagnosticCode = diagnosticCode;
    this.nativeDetail = stage === 'native-token' ? safeNativeDetail(nativeDetail) : undefined;
    if (stage === 'native-token' && nativeDetail) {
      this.nativeReason = reason ?? nativeReason(nativeDetail);
    }
  }
}

export function pushError(stage: PushFailureStage, code: unknown = 'unknown'): PushNotificationError {
  return new PushNotificationError(stage, code);
}

export function asPushError(stage: PushFailureStage, error: unknown): PushNotificationError {
  if (error instanceof PushNotificationError) return error;
  return new PushNotificationError(
    stage,
    errorCode(error),
    stage === 'native-token' ? errorMessage(error) : undefined,
    stage === 'native-token' ? nativeReason(errorMessage(error)) : undefined,
  );
}

export async function atPushStage<T>(stage: PushFailureStage, operation: () => Promise<T> | T): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    throw asPushError(stage, error);
  }
}

export function pushErrorMessage(error: unknown): string {
  const failure = asPushError('unexpected', error);
  if (failure.nativeReason === 'FIS_AUTH_ERROR' || failure.nativeReason === 'FIREBASE_CONFIG') {
    return `Firebase could not verify this app for push notifications. Contact LigTAS support. [PUSH:native-token:${failure.nativeReason}]`;
  }
  if (failure.nativeReason === 'SERVICE_NOT_AVAILABLE') {
    return 'Push setup could not reach Google services. Check your connection and Google Play services, then try again. [PUSH:native-token:SERVICE_NOT_AVAILABLE]';
  }
  return failure.message;
}

/** Sanitized support diagnostics stay out of the resident/official status text. */
export function pushErrorDiagnostic(error: unknown): string {
  const failure = asPushError('unexpected', error);
  return failure.message + (failure.nativeReason ? ` Reason: ${failure.nativeReason}` : '')
    + (failure.nativeDetail ? ` Native error: ${failure.nativeDetail}` : '');
}

export interface PushRegistrationOperations<DeviceToken> {
  currentUid(): string | null;
  getPreviousOwner(): Promise<string | null>;
  prepareChannel(): Promise<void>;
  requestPermission(): Promise<boolean>;
  getDevicePushToken(): Promise<DeviceToken>;
  getExpoPushToken(projectId: string, deviceToken: DeviceToken): Promise<string>;
  writeDeviceRegistration(uid: string, expoToken: string): Promise<void>;
  saveOwner(uid: string): Promise<void>;
}

function ensureSameAccount(expectedUid: string, currentUid: string | null): void {
  if (currentUid !== expectedUid) throw pushError('account-changed', 'account-changed');
}

/** Runs registration in ordered, independently diagnosable stages. */
export async function registerPushDevice<DeviceToken>(
  projectId: string,
  operations: PushRegistrationOperations<DeviceToken>,
): Promise<void> {
  const uid = operations.currentUid();
  if (!uid) throw pushError('authentication', 'no-auth');
  if (!projectId.trim()) throw pushError('configuration', 'missing-project-id');

  const previousOwner = await atPushStage('owner-storage', operations.getPreviousOwner);
  ensureSameAccount(uid, operations.currentUid());
  if (previousOwner && previousOwner !== uid) {
    throw pushError('account-ownership', 'previous-account-registration');
  }

  await atPushStage('channel', operations.prepareChannel);
  ensureSameAccount(uid, operations.currentUid());

  const permissionGranted = await atPushStage('permission', operations.requestPermission);
  if (!permissionGranted) throw pushError('permission', 'permission-not-granted');
  ensureSameAccount(uid, operations.currentUid());

  const deviceToken = await atPushStage('native-token', operations.getDevicePushToken);
  ensureSameAccount(uid, operations.currentUid());

  const expoToken = await atPushStage('expo-token', async () => {
    const token = await operations.getExpoPushToken(projectId, deviceToken);
    if (typeof token !== 'string' || !token.trim()) throw pushError('expo-token', 'missing-expo-token');
    return token;
  });
  ensureSameAccount(uid, operations.currentUid());

  await atPushStage('firestore-write', () => operations.writeDeviceRegistration(uid, expoToken));
  await atPushStage('owner-storage', () => operations.saveOwner(uid));
}
