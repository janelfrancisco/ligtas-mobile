import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

test('attendance provider distinguishes initial loading, saved attendance, errors and recovery', async () => {
  const state: any[] = [];
  let cursor = 0;
  let mounted = false;
  let network: (value: any) => void = () => {};
  let succeed: (value: any) => void = () => {};
  let fail: (error: Error) => void = () => {};
  const requests: any[] = [];
  const exports: any = {};
  const source = readFileSync(new URL('../src/contexts/EvacuationCheckinsContext.tsx', import.meta.url), 'utf8');
  const imports: Record<string, any> = {
    react: {
      createContext: () => ({ Provider: 'Provider' }),
      useState: (initial: any) => {
        const index = cursor++;
        if (!(index in state)) state[index] = typeof initial === 'function' ? initial() : initial;
        return [state[index], (value: any) => { state[index] = typeof value === 'function' ? value(state[index]) : value; }];
      },
      useEffect: (effect: () => void) => { if (!mounted) effect(); },
      useMemo: (calculate: () => any) => calculate(), useCallback: (callback: any) => callback,
    },
    'react/jsx-runtime': { jsx: (type: any, props: any) => ({ type, props }) },
    'react-native': { AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } },
    '@react-native-async-storage/async-storage': { __esModule: true, default: { getItem: async () => JSON.stringify([{ id: 'saved' }]), setItem: async () => {}, removeItem: async () => {} } },
    'expo-network': { addNetworkStateListener: (callback: any) => { network = callback; return { remove() {} }; } },
    '@/contexts/AuthContext': { useAuth: () => ({ initializing: false, user: { id: 'bo', role: 'BARANGAY_OFFICIAL', barangayId: 'borol' } }) },
    '@/services/backendOperation': { backendOperation: () => { requests.push(true); return new Promise((resolve, reject) => { succeed = resolve; fail = reject; }); } },
    '@/services/outbox': { watchUploadedAttendance: () => () => {} },
    '@/services/operationalCache': { watchAttendanceCenters: () => () => {} },
    '@/services/recentCheckins': { recentCheckins: () => ({ entries: [], nextChangeAt: null }) },
  };
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
    exports, require: (name: string) => imports[name] ?? {}, setTimeout, clearTimeout,
  });
  const render = () => { cursor = 0; const view = exports.EvacuationCheckinsProvider({ children: null }); mounted = true; return view.props.value; };
  const flush = async () => { for (let index = 0; index < 8; index++) await Promise.resolve(); };
  assert.equal(render().loading, true);
  await flush();
  assert.equal(render().stale, true);
  assert.equal(render().checkins[0].id, 'saved');
  fail(new Error('Network unavailable'));
  await flush();
  assert.match(render().error, /Unable to refresh attendance/);
  assert.equal(render().loading, false);
  assert.equal(render().checkins[0].id, 'saved');
  network({ isConnected: true });
  succeed([]);
  await flush();
  assert.equal(requests.length, 2);
  assert.equal(render().error, '');
  assert.equal(render().stale, false);
  assert.equal(render().checkins.length, 0);
});
