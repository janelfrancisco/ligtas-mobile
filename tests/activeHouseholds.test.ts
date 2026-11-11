import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { activeHouseholdsAtCenter } from '../src/services/activeHouseholds';
import { reportBarangayLabel } from '../src/services/reportPresentation';
import type { EvacuationCheckin } from '../src/contexts/EvacuationCheckinsContext';

test('center households include older active check-ins, group partial arrivals and omit completed or other-center records', () => {
  const record = { id: 'one', householdId: 'H-12345', householdName: 'Dela Cruz', evacuationCenterId: 'center', evacuationCenter: 'Center', status: 'checked_in', memberIds: ['one'], recordedAt: Date.now() - 48 * 3600000 };
  const records: EvacuationCheckin[] = [record, { ...record, id: 'two', memberIds: ['two'] },
    { ...record, id: 'completed', householdId: 'H-OTHER', status: 'checked_out' },
    { ...record, id: 'different-center', evacuationCenterId: 'other' },
    { ...record, id: 'unnamed', householdId: 'H-UNNAMED', householdName: '', householdDisplayId: 'HH-00002' }];
  assert.deepEqual(activeHouseholdsAtCenter(records, 'center'), [
    { id: 'H-12345', name: 'Dela Cruz', recordIds: ['one', 'two'] },
    { id: 'H-UNNAMED', name: 'HH-00002', recordIds: ['unnamed'] },
  ]);
  assert.deepEqual(activeHouseholdsAtCenter(records, 'missing'), []);
});

test('all existing barangay IDs have readable names without changing the ID or language', () => {
  for (const name of ['Borol 1st', 'Borol 2nd', 'Dalig', 'Longos', 'Panginay', 'Pulong Gubat', 'San Juan', 'Santol', 'Wawa']) {
    const id = `barangay_${name.toLowerCase().replace(/ /g, '_')}`;
    assert.equal(reportBarangayLabel(id), name);
    assert.equal(reportBarangayLabel(name), name);
    assert(id.startsWith('barangay_'));
  }
});

test('center expansion lists households and checks them out without toggling the card', () => {
  let expanded = false;
  let checkedOut: string[] = [];
  const element = (type: unknown, props: any) => ({ type, props });
  const theme: any = new Proxy({}, { get: () => theme });
  const exported: any = {};
  const source = readFileSync(new URL('../app/official/evacuation.tsx', import.meta.url), 'utf8');
  const code = ts.transpileModule(source + '\nexport { CenterCard };', { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  vm.runInNewContext(code, { exports: exported, require: (name: string) => {
    if (name === 'react') return { useState: () => [expanded, (update: (value: boolean) => boolean) => { expanded = update(expanded); }] };
    if (name === 'react/jsx-runtime') return { jsx: element, jsxs: element };
    if (name === 'react-native') return { View: 'View', Pressable: 'Pressable', StyleSheet: { create: (value: unknown) => value } };
    if (name === '@/components/common/LocalizedText') return { LocalizedText: 'Text' };
    if (name === '@/components/buttons/TextButton') return { TextButton: 'TextButton' };
    if (name === '@/theme') return { colors: theme, typography: theme, spacing: theme, radius: theme, fontFamily: theme };
    if (name === '@/services/evacuationCenterMetrics') return { centerOccupancyPercentage: () => 20, availableCenterSpace: () => 8 };
    return {};
  } });
  const elements = (node: any): any[] => Array.isArray(node) ? node.flatMap(elements)
    : node?.props ? [node, ...elements(node.props.children)] : [];
  const center = { id: 'center', name: 'Fixture center', status: 'OPEN', occupied: 2, capacity: 10,
    address: 'Hidden address', description: 'Hidden description', contactNumber: 'Hidden contact' };
  const props = { center, households: [{ id: 'household', name: 'HH-00001', recordIds: ['one', 'two'] }],
    busy: false, onCheckout: (ids: string[]) => { checkedOut = ids; } };
  let nodes = elements(exported.CenterCard(props));
  assert.equal(nodes.some(node => node.props.title === 'Check Out'), false);
  nodes.find(node => node.type === 'Pressable').props.onPress();
  nodes = elements(exported.CenterCard(props));
  assert(nodes.some(node => node.props.children === 'HH-00001'));
  assert(nodes.some(node => node.props.children === center.name));
  assert(!nodes.some(node => [center.address, center.description, center.contactNumber].includes(node.props.children)));
  nodes.find(node => node.props.title === 'Check Out').props.onPress();
  assert.deepEqual(checkedOut, ['one', 'two']);
  assert.equal(expanded, true);
  nodes = elements(exported.CenterCard({ ...props, busy: true }));
  assert.equal(nodes.find(node => node.props.title === 'Check Out').props.disabled, true);
  nodes = elements(exported.CenterCard({ ...props, households: [] }));
  assert(nodes.some(node => node.props.children === 'No households currently checked in.'));
});
