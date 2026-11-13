import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pushErrorMessage,
  pushErrorDiagnostic,
  registerPushDevice,
  type PushRegistrationOperations,
} from '../src/services/pushNotificationRegistration';

type TestDeviceToken = { type: 'fcm'; data: string };

function setup(previousOwner: string | null = null) {
  const calls: string[] = [];
  let uid: string | null = 'resident-1';
  const operations: PushRegistrationOperations<TestDeviceToken> = {
    currentUid: () => uid,
    getPreviousOwner: async () => { calls.push('owner-check'); return previousOwner; },
    prepareChannel: async () => { calls.push('channel'); },
    requestPermission: async () => { calls.push('permission'); return true; },
    getDevicePushToken: async () => { calls.push('native-token'); return { type: 'fcm', data: 'native-token-fixture' }; },
    getExpoPushToken: async () => { calls.push('expo-token'); return 'expo-token-fixture'; },
    writeDeviceRegistration: async (owner, token) => { calls.push(`firestore:${owner}:${token}`); },
    saveOwner: async (owner) => { calls.push(`save-owner:${owner}`); },
  };
  return { calls, operations, changeUid: (next: string | null) => { uid = next; } };
}

test('push registration checks account ownership before prompting or requesting tokens', async () => {
  const { calls, operations } = setup('resident-previous');
  await assert.rejects(
    registerPushDevice('expo-project-id', operations),
    (error: unknown) => {
      const message = pushErrorMessage(error);
      assert.match(message, /still registered to another LigTAS account/);
      assert.match(message, /PUSH:account-ownership:previous-account-registration/);
      return true;
    },
  );
  assert.deepEqual(calls, ['owner-check']);
});

test('registration obtains a native token, requests an Expo token, then saves the owner-scoped device record', async () => {
  const { calls, operations } = setup();
  await registerPushDevice('expo-project-id', operations);
  assert.deepEqual(calls, [
    'owner-check', 'channel', 'permission', 'native-token', 'expo-token',
    'firestore:resident-1:expo-token-fixture', 'save-owner:resident-1',
  ]);
});

test('Firestore registration failures expose a safe permission-stage diagnostic', async () => {
  const { operations } = setup();
  operations.writeDeviceRegistration = async () => {
    throw Object.assign(new Error('token=ExponentPushToken[private]'), { code: 'permission-denied' });
  };
  await assert.rejects(registerPushDevice('expo-project-id', operations), (error: unknown) => {
    const message = pushErrorMessage(error);
    assert.match(message, /could not save this phone’s registration in Firestore/);
    assert.match(message, /PUSH:firestore-write:permission-denied/);
    assert.doesNotMatch(message, /ExponentPushToken|private/);
    return true;
  });
});

test('native FCM failures keep sanitized support diagnostics separate from user-facing errors', async () => {
  const { operations } = setup();
  operations.getDevicePushToken = async () => {
    throw Object.assign(
      new Error('Fetching the token failed: SERVICE_NOT_AVAILABLE; FCM token native-token-fixture; password=private'),
      { code: 'E_REGISTRATION_FAILED' },
    );
  };
  await assert.rejects(registerPushDevice('expo-project-id', operations), (error: unknown) => {
    const message = pushErrorDiagnostic(error);
    assert.match(message, /could not get an FCM device token/);
    assert.match(message, /PUSH:native-token:E_REGISTRATION_FAILED/);
    assert.match(message, /Native error: SERVICE_NOT_AVAILABLE/);
    assert.doesNotMatch(message, /native-token-fixture|password=private/);
    assert.doesNotMatch(pushErrorMessage(error), /Native error|java\.|token-fixture|password/);
    return true;
  });
});

test('native FCM diagnostics redact push tokens, API keys, bearer tokens, and long values', async () => {
  const { operations } = setup();
  const apiKey = 'AIzaSy123456789012345678901234567890123456';
  const bearerToken = 'eyJabcdefghijk.abcdefghijk.abcdefghijk';
  const longValue = 'x'.repeat(100);
  operations.getDevicePushToken = async () => {
    throw Object.assign(
      new Error(
        `Fetching the token failed: API key not valid; token=ExponentPushToken[private-push-token]; apiKey=${apiKey}; Authorization: Bearer ${bearerToken}; extra=${longValue}`,
      ),
      { code: 'E_REGISTRATION_FAILED' },
    );
  };

  await assert.rejects(registerPushDevice('expo-project-id', operations), (error: unknown) => {
    const message = pushErrorDiagnostic(error);
    assert.match(message, /API key not valid/);
    assert.match(message, /token=\[redacted\]/);
    assert.match(message, /apiKey=\[redacted\]/);
    assert.match(message, /Authorization: \[redacted\]/);
    assert.doesNotMatch(message, /private-push-token|AIzaSy|abcdefghijk|x{80}/);
    return true;
  });
});

test('native Firebase initialization errors show the cause without the Expo documentation URL', async () => {
  const { operations } = setup();
  operations.getDevicePushToken = async () => {
    throw Object.assign(
      new Error(
        'Unable to get Firebase Messaging instance. Did you configure `googleServicesFile` path in app config? Make sure to complete the guide at https://docs.expo.dev/push-notifications/fcm-credentials/ : Default FirebaseApp is not initialized in this process.',
      ),
      { code: 'E_REGISTRATION_FAILED' },
    );
  };

  await assert.rejects(registerPushDevice('expo-project-id', operations), (error: unknown) => {
    const message = pushErrorDiagnostic(error);
    assert.match(message, /PUSH:native-token:E_REGISTRATION_FAILED/);
    assert.match(message, /Native error: Default FirebaseApp is not initialized/);
    assert.doesNotMatch(message, /docs\.expo\.dev|https?:\/\//);
    return true;
  });
});

test('FIS_AUTH_ERROR explains the installation verification failure without leaking Java traces or credentials', async () => {
  const { operations, calls } = setup();
  operations.getDevicePushToken = async () => { throw Object.assign(new Error(
    'Fetching the token failed: java.io.IOException: java.util.concurrent.ExecutionException: java.io.IOException: FIS_AUTH_ERROR; apiKey=private-value',
  ), { code: 'E_REGISTRATION_FAILED' }); };
  await assert.rejects(registerPushDevice('expo-project-id', operations), error => {
    assert.match(pushErrorMessage(error), /Firebase could not verify this app/);
    assert.match(pushErrorMessage(error), /PUSH:native-token:FIS_AUTH_ERROR/);
    assert.doesNotMatch(pushErrorMessage(error), /java\.|Exception|private-value|Native error/);
    assert.match(pushErrorDiagnostic(error), /FIS_AUTH_ERROR/);
    assert.doesNotMatch(pushErrorDiagnostic(error), /private-value/);
    return true;
  });
  assert.equal(calls.some(call => call.startsWith('firestore:') || call === 'expo-token'), false);
});

test('a deeply nested FIS cause remains identifiable when the diagnostic excerpt is truncated', async () => {
  const { operations } = setup();
  operations.getDevicePushToken = async () => { throw Object.assign(new Error(
    'java.util.concurrent.ExecutionException: '.repeat(10) + 'java.io.IOException: FIS_AUTH_ERROR',
  ), { code: 'E_REGISTRATION_FAILED' }); };
  await assert.rejects(registerPushDevice('expo-project-id', operations), error => {
    assert.match(pushErrorMessage(error), /PUSH:native-token:FIS_AUTH_ERROR/);
    assert.doesNotMatch(pushErrorMessage(error), /java\.|Exception/);
    assert.match(pushErrorDiagnostic(error), /Reason: FIS_AUTH_ERROR/); return true;
  });
});

test('push support diagnostics redact generic and installation authentication token fields', async () => {
  const { operations } = setup();
  operations.getDevicePushToken = async () => { throw Object.assign(new Error(
    'FIS_AUTH_ERROR; token=short-private-token; authToken=short-auth-value; installationToken=installation-private',
  ), { code: 'E_REGISTRATION_FAILED' }); };
  await assert.rejects(registerPushDevice('expo-project-id', operations), error => {
    const diagnostic = pushErrorDiagnostic(error);
    assert.doesNotMatch(diagnostic, /short-private-token|short-auth-value|installation-private/);
    assert.match(diagnostic, /FIS_AUTH_ERROR/); return true;
  });
});

test('Expo registration failures identify the Expo stage and redact raw SDK messages', async () => {
  const { operations } = setup();
  operations.getExpoPushToken = async () => {
    throw Object.assign(new Error('ExpoPushToken[private-token] service-account-password=private'), { code: 'ERR_NETWORK' });
  };
  await assert.rejects(registerPushDevice('expo-project-id', operations), (error: unknown) => {
    const message = pushErrorMessage(error);
    assert.match(message, /Expo could not register this device token/);
    assert.match(message, /PUSH:expo-token:ERR_NETWORK/);
    assert.doesNotMatch(message, /private-token|service-account-password/);
    return true;
  });
});

test('denied permission stops before either push token is requested', async () => {
  const { calls, operations } = setup();
  operations.requestPermission = async () => { calls.push('permission'); return false; };
  await assert.rejects(registerPushDevice('expo-project-id', operations), (error: unknown) => {
    assert.match(pushErrorMessage(error), /Notification permission is off/);
    return true;
  });
  assert.deepEqual(calls, ['owner-check', 'channel', 'permission']);
});

test('registration stops if the signed-in account changes before the Firestore write', async () => {
  const { calls, operations, changeUid } = setup();
  operations.getExpoPushToken = async () => {
    changeUid('resident-2');
    return 'expo-token-fixture';
  };
  await assert.rejects(registerPushDevice('expo-project-id', operations), (error: unknown) => {
    assert.match(pushErrorMessage(error), /account changed during push setup/);
    return true;
  });
  assert.equal(calls.some((call) => call.startsWith('firestore:')), false);
});
