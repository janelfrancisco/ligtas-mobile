import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const requireFromTests = createRequire(join(process.cwd(), 'tests', 'googleServicesConfig.test.ts'));
const { validateGoogleServicesConfig } = requireFromTests('../scripts/validateGoogleServicesConfig.cjs') as {
  validateGoogleServicesConfig: (
    filePath: string,
    expected: { expectedProjectId: string; expectedPackage: string },
    ) => boolean;
};

const expected = {
  expectedProjectId: 'ligtas-d7a4c',
  expectedPackage: 'com.anonymous.ligtasmobile',
};

function withConfig(config: unknown, run: (filePath: string) => void) {
  const directory = mkdtempSync(join(tmpdir(), 'ligtas-firebase-config-'));
  const filePath = join(directory, 'google-services.json');
  try {
    writeFileSync(filePath, JSON.stringify(config), 'utf8');
    run(filePath);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test('accepts the Android Firebase config for the expected LigTAS project and package', () => {
  withConfig({
    project_info: { project_id: 'ligtas-d7a4c', project_number: '778494737546' },
    client: [{
      api_key: [{ current_key: 'AIza' + 'x'.repeat(35) }],
      client_info: {
        mobilesdk_app_id: '1:778494737546:android:testapp',
        android_client_info: { package_name: 'com.anonymous.ligtasmobile' },
      },
    }],
  }, (filePath) => {
    assert.equal(validateGoogleServicesConfig(filePath, expected), true);
  });
});

test('rejects a missing or malformed Android Firebase config without exposing its contents', () => {
  const directory = mkdtempSync(join(tmpdir(), 'ligtas-firebase-config-'));
  try {
    assert.throws(() => validateGoogleServicesConfig(join(directory, 'missing.json'), expected), /configuration file is missing/);
    const malformedFile = join(directory, 'malformed.json');
    writeFileSync(malformedFile, '{not-json}', 'utf8');
    assert.throws(() => validateGoogleServicesConfig(malformedFile, expected), /not valid JSON/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('rejects another Firebase project or Android package', () => {
  withConfig({
    project_info: { project_id: 'different-project', project_number: '1234567890' },
    client: [{
      client_info: {
        mobilesdk_app_id: '1:1234567890:android:testapp',
        android_client_info: { package_name: 'com.example.other' },
      },
    }],
  }, (filePath) => {
    assert.throws(() => validateGoogleServicesConfig(filePath, expected), /does not match the LigTAS Firebase project/);
  });
});

test('rejects incomplete or inconsistent Firebase Installations options without exposing keys', () => {
  const client = { api_key: [{ current_key: 'AIza' + 'x'.repeat(35) }], client_info: {
    mobilesdk_app_id: '1:778494737546:android:testapp', android_client_info: { package_name: expected.expectedPackage },
  } };
  const config = (clients: unknown[]) => ({ project_info: { project_id: expected.expectedProjectId, project_number: '778494737546' }, client: clients });
  const invalid = [
    { ...client, api_key: [] },
    { ...client, api_key: [{ current_key: 'invalid-private-value' }] },
    { ...client, client_info: { ...client.client_info, mobilesdk_app_id: '1:999:android:wrong-sender' } },
    { ...client, client_info: { ...client.client_info, mobilesdk_app_id: '1:778494737546:web:wrong-platform' } },
  ];
  for (const bad of invalid) withConfig(config([bad]), file => assert.throws(() => validateGoogleServicesConfig(file, expected), error => {
    assert.doesNotMatch(String(error), /invalid-private-value|AIza/); return true;
  }));
  withConfig(config([client, client]), file => assert.throws(() => validateGoogleServicesConfig(file, expected)));
});
