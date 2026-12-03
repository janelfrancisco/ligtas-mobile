import * as reportOrder from '../src/services/reportOrder';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

const tick = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
function nodes(tree: any): any[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  return tree?.props ? [tree, ...nodes(tree.props.children)] : [];
}
function harness() {
  const state: any[] = [], requests: any[] = [];
  let cursor = 0, effectDeps: unknown[] | undefined, cleanup: (() => void) | undefined, inEffect = false;
  const jsx = (type: unknown, props: any, key: string) => ({ type, props, key });
  const output: any = {};
  const imports: Record<string, any> = {
    react: {
      useState(initial: unknown) {
        const index = cursor++;
        if (!(index in state)) state[index] = initial;
        return [state[index], (value: any) => {
          assert.equal(inEffect, false, 'state resets must run in events, not synchronously in effects');
          state[index] = typeof value === 'function' ? value(state[index]) : value;
        }];
      },
      useEffect(callback: () => (() => void), deps: unknown[]) {
        if (effectDeps && deps.every((value, index) => value === effectDeps![index])) return;
        cleanup?.(); effectDeps = deps;
        inEffect = true;
        try { cleanup = callback(); } finally { inEffect = false; }
      },
    },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { Alert: {}, Image: 'Image', Modal: 'Modal', Pressable: 'Pressable', ScrollView: 'ScrollView', View: 'View', StyleSheet: { create: (value: unknown) => value } },
    '@/components/common/LocalizedText': { LocalizedText: 'Text' },
    '@/services/reportOrder': reportOrder,
    '@/theme': { colors: { text: {} }, fontFamily: {} },
    '@/services/backendOperation': { backendOperation: (...args: unknown[]) => new Promise((resolve, reject) => requests.push({ args, resolve, reject })) },
  };
  const code = ts.transpileModule(readFileSync(new URL('../src/components/reports/RelatedReportGrouping.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports: output, require: (name: string) => { assert.ok(name in imports, name); return imports[name]; } });
  const wrapper = (id: string) => output.RelatedReportGrouping({ reportId: id, disabled: false, onSaved() {}, onBusyChange() {} });
  const render = (id = 'report-a') => { cursor = 0; const element = wrapper(id); return nodes(element.type(element.props)); };
  return { wrapper, render, requests, unmount: () => cleanup?.() };
}

test('related-report retry resets loading in the event and recovers without an effect state reset', async () => {
  const h = harness();
  assert.ok(h.render().some(node => node.props.children === 'Loading related reports...'));
  assert.deepEqual(Array.from(h.requests[0].args), ['reports/report-a/related', undefined, 'GET']);
  h.requests[0].reject(new Error('offline')); await tick();
  const retry = h.render().find(node => node.type === 'Pressable' && nodes(node).some(child => child.props.children === 'Retry'));
  assert.ok(retry); retry.props.onPress();
  const loading = h.render();
  assert.ok(loading.some(node => node.props.children === 'Loading related reports...'));
  assert.equal(loading.some(node => node.props.accessibilityRole === 'alert'), false);
  h.requests[1].resolve([{ id: 'related-b', location: 'Wawa' }]); await tick();
  const loaded = h.render();
  assert.ok(loaded.some(node => node.props.children === 'Wawa'));
  loaded.find(node => node.props.accessibilityRole === 'checkbox').props.onPress();
  assert.ok(h.render().some(node => Array.isArray(node.props.children) && node.props.children.includes(' (2)')));
  h.unmount();
});

test('changing reports creates a new keyed state boundary and ignores the previous request after unmount', async () => {
  const previous = harness(), current = harness();
  assert.notEqual(previous.wrapper('report-a').key, previous.wrapper('report-b').key);
  previous.render(); previous.unmount();
  current.render('report-b');
  current.requests[0].resolve([]); await tick();
  previous.requests[0].resolve([{ id: 'old', location: 'Old report' }]); await tick();
  const currentTree = current.render('report-b');
  assert.equal(currentTree.some(node => node.props.children === 'Old report'), false);
  assert.ok(currentTree.some(node => node.props.children === 'No potentially related reports found.'));
  current.unmount();
});
