import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pushErrorMessage,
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

test('native FCM acquisition failures identify that stage without exposing error text or token data', async () => {
  const { operations } = setup();
  operations.getDevicePushToken = async () => {
    throw Object.assign(new Error('FCM token native-token-fixture; password=private'), { code: 'E_MISSING_GOOGLE_SERVICES_JSON' });
  };
  await assert.rejects(registerPushDevice('expo-project-id', operations), (error: unknown) => {
    const message = pushErrorMessage(error);
    assert.match(message, /could not get an FCM device token/);
    assert.match(message, /PUSH:native-token:E_MISSING_GOOGLE_SERVICES_JSON/);
    assert.doesNotMatch(message, /native-token-fixture|password=private/);
    return true;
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
