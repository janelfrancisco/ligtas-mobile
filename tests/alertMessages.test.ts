import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as validation from '../src/services/validation';
import * as alertCache from '../src/services/alertCache';
import * as alertNavigation from '../src/services/alertNavigation';
import * as alertFeed from '../src/services/alertFeed';

test('published alerts update in the resident feed and open details, with scope and expiry enforced', () => {
  const source = readFileSync(new URL('../src/services/alerts.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exported: any = {};
  const listeners = new Map<string, (snapshot: any) => void>();
  const timers = new Map<number, { at: number; run: () => void }>();
  let nextTimer = 0;
  let now = 1_800_000_000_000;

  vm.runInNewContext(code, {
    exports: exported,
    Date: class extends Date { static now() { return now; } },
    setTimeout: (run: () => void, delay: number) => {
      const id = ++nextTimer;
      timers.set(id, { at: now + delay, run });
      return id;
    },
    clearTimeout: (id: number) => timers.delete(id),
    require: (name: string) => {
      if (name === '@react-native-async-storage/async-storage') {
        return { getItem: async () => null, setItem: async () => undefined };
      }
      if (name === 'react-native') return { AppState: { addEventListener: () => ({ remove() {} }) } };
      if (name === 'firebase/firestore') return {
        collection: () => 'collection',
        query: (_collection: unknown, status: any) => status.value.includes('expired') ? 'history' : 'feed',
        where: (_field: string, _operator: string, value: unknown) => ({value}),
        doc: (_db: unknown, _collection: string, id: string) => id,
        onSnapshot: (key: string, _options: unknown, onNext: (snapshot: any) => void) => {
          listeners.set(key, onNext);
          return () => listeners.delete(key);
        },
      };
      if (name.includes('validation')) return validation;
      if (name.includes('alertCache')) return alertCache;
      if (name.includes('alertNavigation')) return alertNavigation;
      if (name.includes('alertFeed')) return {
        ...alertFeed,
        mobileAlertStatus: (data: Parameters<typeof alertFeed.mobileAlertStatus>[0], at = now) => alertFeed.mobileAlertStatus(data, at),
      };
      if (name.includes('firebase')) return { db: {} };
      throw new Error(name);
    },
  });

  let visible: any[] = [];
  let detail: any;
  const stopFeed = exported.watchAlerts((items: any[]) => { visible = items; }, (error: unknown) => { throw error; }, 'barangay_borol_1st');
  const stopDetail = exported.watchAlertDetails('web-alert', 'barangay_borol_1st', (item: any) => { detail = item; }, (error: unknown) => { throw error; });
  const metadata = { fromCache: false };
  const data = {
    status: 'active', title: 'Flood warning', message: 'LGU message\n' + 'Stay alert. '.repeat(100),
    source: 'LGU', severityLevel: 'Critical', publishedAt: new Date(now),
    locationScope: { type: 'barangay', barangayIds: ['Borol First'] },
  };
  const update = (value: Record<string, unknown>) => {
    const record = { id: 'web-alert', data: () => value, exists: () => true, metadata };
    listeners.get('feed')?.({ docs: value.status === 'expired' ? [] : [record], metadata });
    listeners.get('history')?.({ docs: value.status === 'expired' ? [record] : [], metadata });
    listeners.get('web-alert')?.(record);
  };

  update(data);
  assert.equal(visible[0].description, data.message);
  assert.equal(visible[0].category, 'Critical');
  assert.equal(detail.description, data.message);

  update({ ...data, message: 'Updated LGU instructions' });
  assert.equal(visible[0].description, 'Updated LGU instructions');
  assert.equal(detail.description, 'Updated LGU instructions');

  update({ ...data, locationScope: { type: 'barangay', barangayIds: ['barangay_wawa'] } });
  assert.equal(visible.length, 0);
  assert.equal(detail, null);
  update({ ...data, coverageArea: 'municipality' });
  assert.equal(visible.length, 1);

  for (const status of ['draft', 'cancelled', 'resolved', 'deactivated']) {
    update({ ...data, status });
    assert.equal(visible.length, 0);
    assert.equal(detail, null);
  }

  update({ ...data, status: 'expired' });
  assert.equal(visible.length, 1);
  assert.equal(visible[0].status, 'Expired');
  assert.equal((detail as { status: string } | null)?.status, 'Expired');

  update({...data,validityMode:'manual',expiresAt:{toMillis:()=>now-1000}});
  assert.equal(visible.length,1);
  assert.equal(timers.size,0);

  const expiresAt = now + 1000;
  update({ ...data, expiresAt: { toMillis: () => expiresAt } });
  assert.equal(visible.length, 1);
  const due = [...timers.values()];
  assert.equal(due.length, 2);
  now += 1000;
  for (const timer of due) timer.run();
  assert.equal(visible.length, 1);
  assert.equal(visible[0].status, 'Expired');
  assert.equal((detail as { status: string } | null)?.status, 'Expired');

  stopFeed();
  stopDetail();
  assert.equal(listeners.size, 0);
  assert.equal(timers.size, 0);
});
