import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readWithTimeout } from '../src/services/readTimeout';
test('reads complete normally or return a bounded connection error', async () => {
  assert.equal(await readWithTimeout(Promise.resolve(42)), 42);
  await assert.rejects(readWithTimeout(new Promise(() => {}), 10), /timed out/);
  await assert.rejects(readWithTimeout(Promise.reject(new Error('permission denied'))), /permission denied/);
});
