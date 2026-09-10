export class PendingOperationError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

export type OperationGuard = { signal: AbortSignal; assertActive: () => void };

// A timeout cannot retract an accepted write. Callers must use stable IDs and
// check this guard before every later side effect, including transaction retries.
export async function runGuarded<T>(isCurrent: () => boolean, run: (guard: OperationGuard) => Promise<T>, timeoutMs = 45000): Promise<T> {
  const controller = new AbortController();
  let ended = false;
  let timer: ReturnType<typeof setTimeout>;
  const assertActive = () => {
    if (!isCurrent()) throw new PendingOperationError('sync/session-changed', 'Sign in to the account that saved this item.');
    if (ended) throw new PendingOperationError('sync/timeout', 'The connection timed out. Your saved item will be retried.');
  };
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ended = true;
      controller.abort();
      reject(new PendingOperationError('sync/timeout', 'The connection timed out. Your saved item will be retried.'));
    }, timeoutMs);
  });
  try {
    assertActive();
    return await Promise.race([Promise.resolve().then(() => run({ signal: controller.signal, assertActive })), timeout]);
  } finally {
    ended = true;
    clearTimeout(timer!);
    controller.abort();
  }
}

export function serialExecutor() {
  let tail = Promise.resolve();
  return <T>(operation: () => Promise<T>): Promise<T> => {
    const result = tail.then(operation);
    tail = result.then(() => undefined, () => undefined);
    return result;
  };
}

export function pendingFailure(error: unknown) {
  const code = String((error as { code?: string })?.code ?? '');
  if (['sync/session-changed', 'auth/user-token-expired', 'auth/invalid-user-token', 'unauthenticated', 'auth/user-disabled'].includes(code)) {
    return { retryable: true, message: 'Sign in again to upload this saved item.' };
  }
  if (['sync/timeout', 'unavailable', 'deadline-exceeded', 'auth/network-request-failed', 'aborted', 'resource-exhausted'].includes(code)
    || (error as Error)?.name === 'AbortError' || /network|offline|timed out|fetch/i.test(String(error))) {
    return { retryable: true, message: 'Waiting for a connection. Your item is saved on this device.' };
  }
  return { retryable: false, message: error instanceof Error ? error.message : 'Unable to upload. Please review and retry.' };
}
