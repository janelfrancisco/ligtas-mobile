import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import * as emergency from '../src/services/emergencyModeState';
import { isForegroundTransition } from '../src/services/accountActivity';

const tick = async () => { for (let i = 0; i < 16; i++) await Promise.resolve(); };
function harness(role = 'RESIDENT') {
  let state = emergency.INITIAL_EMERGENCY_VIEW_STATE, mounted = false;
  const cleanups: (() => void)[] = [], requests: any[] = [], snapshots: any[] = [], notices: any[] = [];
  let network: (value: any) => void = () => {}, foreground: (value: string) => void = () => {};
  let listeners = 0, stopped = 0, networkRemoved = false;
  const cache = new Map<string, string>();
  const imports: Record<string, any> = {
    react: { createContext: () => ({ Provider: 'Provider' }), useRef: (value: any) => ({ current: value }),
      useReducer: () => [state, (action: any) => { state = emergency.reduceEmergencyViewState(state, action); }],
      useEffect: (callback: () => any) => { if (!mounted) { const cleanup = callback(); if (cleanup) cleanups.push(cleanup); } } },
    'react/jsx-runtime': { jsx: (_type: any, props: any) => props },
    'react-native': { Alert: { alert: (...args: any[]) => notices.push(args) }, AppState: { currentState: 'active', addEventListener: (_type: string, callback: any) => { foreground = callback; return { remove() {} }; } } },
    'expo-network': { addNetworkStateListener: (callback: any) => { network = callback; return { remove() { networkRemoved = true; } }; }, getNetworkStateAsync: async () => ({ isConnected: false }) },
    '@react-native-async-storage/async-storage': { __esModule: true, default: { getItem: async (key: string) => cache.get(key) ?? null, setItem: async (key: string, value: string) => { cache.set(key, value); } } },
    'firebase/firestore': { doc: () => ({}), onSnapshot: (_ref: any, _options: any, next: any, error: any) => { snapshots.push({ next, error }); listeners++; return () => { stopped++; }; },
      getDocFromServer: () => new Promise((resolve, reject) => { requests.push({ resolve: (active: boolean, revision: number) => resolve({ data: () => ({ active, revision }) }), reject }); }) },
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'account', role }, initializing: false }) },
    '@/contexts/LanguageContext': { useLanguage: () => ({ t: (value: string) => value }) },
    '@/services/accountActivity': { isForegroundTransition }, '@/services/firebase': { db: {} }, '@/services/emergencyModeState': emergency,
  };
  const output: any = {};
  const code = ts.transpileModule(readFileSync(new URL('../src/contexts/EmergencyModeContext.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports: output, setTimeout: () => 1, clearTimeout() {}, require: (name: string) => { assert.ok(name in imports, name); return imports[name]; } });
  const render = () => { const value = output.EmergencyModeProvider({ children: null }).value; mounted = true; return value; };
  render();
  return { render, requests, snapshots, notices, cache, state: () => state, listeners: () => listeners, stopped: () => stopped,
    network: (connected: boolean) => network({ isConnected: connected, isInternetReachable: connected }), foreground,
    cleanup: () => cleanups.forEach(cleanup => cleanup()), networkRemoved: () => networkRemoved,
    snapshot(active: boolean, revision: number, fromCache = false) { snapshots.at(-1).next({ exists: () => true, metadata: { hasPendingWrites: false, fromCache }, data: () => ({ active, revision }) }); } };
}
test('resident and BO refresh both Emergency Mode enable and disable on reconnect without restart', async () => {
  for (const role of ['RESIDENT', 'BARANGAY_OFFICIAL']) {
    const h = harness(role); await tick(); h.snapshot(false, 1, true);
    h.network(true); assert.equal(h.requests.length, 2);
    h.requests[1].resolve(true, 2); await tick(); assert.equal(h.render().viewActive, true);
    h.network(false); h.network(true); h.requests[2].resolve(false, 3); await tick(); assert.equal(h.render().viewActive, false);
    assert.equal(h.listeners(), 1); h.cleanup(); assert.equal(h.stopped(), 1); assert.equal(h.networkRemoved(), true);
  }
});
test('stale requests from before disconnection cannot undo the fresh authoritative state', async () => {
  const h = harness(); await tick(); h.network(true); h.requests[1].resolve(true, 2); await tick();
  h.requests[0].resolve(false, 1); await tick(); assert.equal(h.render().active, true); h.cleanup();
});
test('repeated reconnect events are coalesced and do not create duplicate listeners or polling', async () => {
  const h = harness(); await tick(); h.network(true);
  for (let i = 0; i < 10; i++) h.network(true);
  assert.equal(h.requests.length, 2); assert.equal(h.listeners(), 1);
  h.requests[1].resolve(true, 2); await tick(); assert.equal(h.requests.length, 2); h.cleanup();
});
test('foreground refresh applies a disable and failed reads retain the last known mode', async () => {
  const h = harness(); await tick(); h.network(true); h.requests[1].resolve(true, 2); await tick();
  h.foreground('background'); h.foreground('active'); assert.equal(h.requests.length, 3);
  h.requests[2].reject(new Error('offline')); await tick(); assert.equal(h.render().active, true);
  h.foreground('background'); h.foreground('active'); h.requests[3].resolve(false, 3); await tick(); assert.equal(h.render().active, false); h.cleanup();
});
test('foreground recheck does not wait behind a stalled pre-background server request', async () => {
  const h = harness(); await tick(); h.network(true);
  h.foreground('background'); h.foreground('active'); assert.equal(h.requests.length, 3);
  h.requests[2].resolve(true, 3); await tick();
  h.requests[1].resolve(false, 2); await tick(); assert.equal(h.render().active, true); h.cleanup();
});
test('a terminated listener resumes once after reconnect and newer snapshots win over older reads', async () => {
  const h = harness(); await tick(); h.snapshots[0].error(new Error('unavailable')); h.network(true);
  assert.equal(h.listeners(), 2); assert.equal(h.stopped(), 1);
  h.snapshot(true, 3); h.requests[1].resolve(false, 2); await tick(); assert.equal(h.render().active, true); h.cleanup();
});
test('resident preview stays independent and officials cannot activate the resident preview', async () => {
  for (const role of ['RESIDENT', 'BARANGAY_OFFICIAL']) {
    const h = harness(role); await tick(); h.snapshot(false, 1);
    h.render().setViewMode(true); assert.equal(h.render().viewActive, role === 'RESIDENT'); assert.equal(h.render().active, false);
    h.snapshot(true, 2); await tick(); assert.equal(h.render().viewActive, true); h.cleanup();
  }
});
test('cleanup ignores late network responses and old-account snapshots', async () => {
  const h = harness(); await tick(); h.cleanup(); h.requests[0].resolve(true, 2); h.snapshot(true, 3); await tick();
  assert.equal(h.state().uid, null); assert.equal(h.notices.length, 0);
});
