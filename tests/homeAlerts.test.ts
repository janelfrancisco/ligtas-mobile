import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

test('the shared resident feed subscribes to the account barangay and reconciles after errors', () => {
  const source = readFileSync(new URL('../src/contexts/ResidentAlertsContext.tsx', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exported: any = {};
  let index = 0;
  const states: any[] = [], effects: { callback: () => any; deps: any[] }[] = [];
  let change: (items: any[], info: { stale: boolean }) => void = () => {}, fail: () => void = () => {};
  let requestedScope: string | null | undefined;
  let unsubscribed = false;
  const theme: any = new Proxy(() => {}, { get: () => theme });
  const element = (type: any, props: any) => ({ type, props });
  const react = {
    createContext: () => ({ Provider: 'Provider' }),
    useCallback: (callback: () => void) => callback,
    useState: (initial: any) => { const slot = index++; if (!(slot in states)) states[slot] = initial; return [states[slot], (value: any) => { states[slot] = typeof value === 'function' ? value(states[slot]) : value; }]; },
    useRef: (value: any) => ({ current: value }),
    useEffect: (callback: () => any, deps: any[]) => effects.push({ callback, deps }),
  };
  vm.runInNewContext(code, { exports: exported, require: (name: string) => {
    if (name === 'react') return react;
    if (name === 'react/jsx-runtime') return { jsx: element, jsxs: element };
    if (name === 'react-native') return { StyleSheet: { create: (styles: any) => styles } };
    if (name.endsWith('/AuthContext')) return { useAuth: () => ({ user: { id: 'resident-1', role: 'RESIDENT', barangayId: 'barangay_santol' }, hasSessionLogin: true }) };
    if (name.endsWith('/LanguageContext')) return { useLanguage: () => ({ t: (text: string) => text }) };
    if (name.endsWith('/theme')) return { colors: theme, fontFamily: theme, typography: theme };
    if (name.endsWith('/alerts')) return { watchAlerts: (onChange: any, onError: any, scope: any) => { change = onChange; fail = onError; requestedScope = scope; return () => { unsubscribed = true; }; } };
    return {};
  } });
  exported.ResidentAlertsProvider({ children: null });
  const stop = effects[0].callback();
  assert.equal(requestedScope, 'barangay_santol');
  assert.ok(effects[0].deps.includes('barangay_santol'));
  fail(); assert.equal(states[1].error, true);
  change([1, 2, 3, 4].map(id => ({ id: String(id), title: 'Alert ' + id, category: 'Weather', description: 'Instructions', source: 'LGU', timestamp: 'Today' })), { stale: false });
  assert.equal(states[1].error, false);
  assert.equal(states[1].scope, 'barangay_santol');
  assert.equal(states[1].alerts.length, 4);
  assert.equal(states[1].alerts[0].title, 'Alert 1');
  stop(); assert.equal(unsubscribed, true);
});
