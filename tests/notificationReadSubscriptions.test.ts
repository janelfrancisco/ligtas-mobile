import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { isPublished } from '../src/services/validation';

test('read flags and profile echoes update the inbox without restarting its live report, alert or membership queries', async () => {
  const states: any[] = [], memos: any[] = [], effects: any[] = [], listeners: any[] = [], writes: any[] = [];
  let stateIndex = 0, memoIndex = 0, effectIndex = 0;
  let user = { id: 'resident', role: 'RESIDENT', barangayId: 'barangay_wawa', name: 'Original name' };
  const jsx = (type: unknown, props: any, key: string) => ({ type, props, key });
  const equal = (a: unknown[], b: unknown[]) => a && b && a.length === b.length && a.every((value, index) => value === b[index]);
  const imports: Record<string, any> = {
    react: {
      createContext: () => ({ Provider: 'Provider' }), useCallback: (fn: unknown) => fn,
      useState(initial: any) { const i = stateIndex++; if (!(i in states)) states[i] = initial; return [states[i], (value: any) => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
      useMemo(fn: () => any, deps: unknown[]) { const i = memoIndex++; if (!memos[i] || !equal(memos[i].deps, deps)) memos[i] = { deps, value: fn() }; return memos[i].value; },
      useEffect(fn: () => any, deps: unknown[]) { const i = effectIndex++; if (effects[i] && equal(effects[i].deps, deps)) return; effects[i]?.stop?.(); effects[i] = { deps, stop: fn() }; },
    },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    '@react-native-async-storage/async-storage': { __esModule: true, default: { getItem: async () => null, setItem: async () => {}, multiSet: async () => {} } },
    'firebase/firestore': {
      collection: (_db: unknown, name: string) => ({ name }), doc: (_db: unknown, name: string, id: string) => ({ name, id }),
      query: (ref: any, ...filters: unknown[]) => ({ ...ref, filters }), where: (...args: unknown[]) => args,
      onSnapshot(ref: any, next: any) { const listener = { ref, next, stopped: false }; listeners.push(listener); return () => { listener.stopped = true; }; },
      updateDoc: async (...args: unknown[]) => { writes.push(args); }, arrayUnion: (...values: unknown[]) => values, serverTimestamp: () => 'server-time',
    },
    '@/contexts/AuthContext': { useAuth: () => ({ user, initializing: false }) },
    '@/contexts/EmergencyModeContext': { useEmergencyMode: () => ({ mode: null }) },
    '@/services/firebase': { db: {} }, '@/services/validation': { isPublished }, '@/services/firestoreMappers': { timestampText: () => 'Recently' },
  };
  const output: any = {};
  const originalSource = readFileSync(new URL('../src/contexts/NotificationsContext.tsx', import.meta.url), 'utf8');
  const provider = originalSource.includes('function AccountNotificationsProvider(') ? 'AccountNotificationsProvider' : 'NotificationsProvider';
  const source = originalSource + (provider === 'AccountNotificationsProvider' ? '\nexport { AccountNotificationsProvider };' : '');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(code, { exports: output, require: (name: string) => { assert.ok(name in imports, name); return imports[name]; }, console });
  const render = () => { stateIndex = memoIndex = effectIndex = 0; return output[provider]({ children: null }).props.value; };
  const emit = (name: string, values: any[]) => listeners.findLast(item => item.ref.name === name && !item.stopped).next({ docs: values.map(item => ({ id: item.id, data: () => item })) });
  render();
  const profile = listeners.find(item => item.ref.name === 'users');
  profile.next({ data: () => ({ readNotifications: [] }) });
  emit('reports', [{ id: 'r1', reporterId: 'resident', status: 'Verified', location: 'Wawa' }]);
  await Promise.resolve();
  assert.equal(listeners.length, 4);
  let value = render();
  value.markAsRead('report:r1:verified');
  value = render();
  assert.equal(value.notifications.find((item: any) => item.id === 'report:r1:verified').read, true);
  profile.next({ data: () => ({ readNotifications: ['report:r1:verified'] }) });
  user = { ...user, name: 'Updated name' }; render();
  assert.equal(listeners.length, 4, 'read acknowledgements and unrelated profile changes must not re-query collections');
  assert.equal(listeners.filter(item => !item.stopped).length, 4);
  emit('reports', [{ id: 'r1', reporterId: 'resident', status: 'Resolved', location: 'Wawa' }]);
  assert.equal(render().notifications.find((item: any) => item.id === 'report:r1:resolved').read, false);
  assert.equal(writes.length, 1); assert.equal(writes[0][0].id, 'resident');
  user = { ...user, barangayId: 'barangay_dalig' }; render();
  assert.equal(listeners.length, 7, 'an actual authorization scope change must rebuild the three scoped listeners');
  effects.forEach(effect => effect.stop?.());
  assert.ok(listeners.every(item => item.stopped));
});
