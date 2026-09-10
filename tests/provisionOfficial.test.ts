import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const { parseOptions } = require('../scripts/seed-official-account.js');
const args = ['--project', 'demo-ligtas-tests', '--email', 'official@example.org',
  '--name', 'Test Official', '--barangay', 'borol_1st'];

test('official provisioning requires an explicit project, role and barangay', () => {
  assert.throws(() => parseOptions([]), /project/);
  assert.throws(() => parseOptions(args.slice(0, -2)), /barangay/);
  assert.throws(() => parseOptions([...args, '--role', 'UNKNOWN']), /Role/);
  assert.equal(parseOptions(args).apply, false);
  assert.equal(parseOptions([...args, '--apply']).apply, true);
});

test('the provisioning preview succeeds without credentials or a password', () => {
  const output = execFileSync(process.execPath, [require.resolve('../scripts/seed-official-account.js'), ...args], {
    encoding: 'utf8', env: { ...process.env, GOOGLE_APPLICATION_CREDENTIALS: 'nonexistent.json', LIGTAS_INITIAL_PASSWORD: '' },
  });
  assert.match(output, /Preview only/);
  assert.match(output, /No account or database changes/);
});
