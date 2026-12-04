import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { activeHouseholdsAtCenter, attendanceCheckoutHistory } from '../src/services/activeHouseholds';
import { reportBarangayLabel } from '../src/services/reportPresentation';
import * as centerMetrics from '../src/services/evacuationCenterMetrics';
import type { EvacuationCheckin } from '../src/contexts/EvacuationCheckinsContext';

test('center households include older active check-ins, group partial arrivals and omit completed or other-center records', () => {
  const record = { id: 'one', householdId: 'H-12345', householdName: 'Dela Cruz', evacuationCenterId: 'center', evacuationCenter: 'Center', status: 'checked_in', memberIds: ['one'], recordedAt: Date.now() - 48 * 3600000 };
  const records: EvacuationCheckin[] = [record, { ...record, id: 'two', memberIds: ['two'] },
    { ...record, id: 'completed', householdId: 'H-OTHER', status: 'checked_out' },
    { ...record, id: 'different-center', evacuationCenterId: 'other' },
    { ...record, id: 'unnamed', householdId: 'H-UNNAMED', householdName: '', householdDisplayId: 'HH-00002' }];
  assert.deepEqual(activeHouseholdsAtCenter(records, 'center').map(({id,name,recordIds})=>({id,name,recordIds})), [
    { id: 'H-12345', name: 'Dela Cruz', recordIds: ['one', 'two'] },
    { id: 'H-UNNAMED', name: 'HH-00002', recordIds: ['unnamed'] },
  ]);
  assert.deepEqual(activeHouseholdsAtCenter(records, 'missing'), []);
  assert.deepEqual(activeHouseholdsAtCenter(records,'center')[0].members.map(member=>[member.id,member.recordId]),[['one','one'],['two','two']]);
});

test('all existing barangay IDs have readable names without changing the ID or language', () => {
  for (const name of ['Borol 1st', 'Borol 2nd', 'Dalig', 'Longos', 'Panginay', 'Pulong Gubat', 'San Juan', 'Santol', 'Wawa']) {
    const id = `barangay_${name.toLowerCase().replace(/ /g, '_')}`;
    assert.equal(reportBarangayLabel(id), name);
    assert.equal(reportBarangayLabel(name), name);
    assert(id.startsWith('barangay_'));
  }
});

test('individual checkout history includes partial and fully checked out stays without listing active members as checked out', () => {
  const first: EvacuationCheckin = {id:'r1',householdId:'h1',evacuationCenter:'Center A',recordedAt:100,status:'checked_in',memberIds:['b'],memberNames:['B'],
    originalMemberIds:['a','b'],originalMemberNames:['A','B'],memberCheckouts:{a:{checkedOutAt:200}}};
  const completed: EvacuationCheckin = {id:'r2',householdId:'h1',evacuationCenter:'Center B',recordedAt:50,status:'checked_out',memberIds:['c'],memberNames:['C'],checkedOutAt:150};
  const records=[first,completed],before=JSON.stringify(records);
  assert.deepEqual(attendanceCheckoutHistory(records).map(row=>[row.memberId,row.center,row.checkedOutAt]),[['a','Center A',200],['c','Center B',150]]);
  assert.equal(JSON.stringify(records),before);
});

const center = { id: 'center-a', name: 'Center A', barangay: 'barangay_borol_1st', status: 'OPEN', occupied: 2, capacity: 10,
  address: 'Private address', description: 'Fixture description', contactNumber: 'Fixture contact' };
const record: EvacuationCheckin = {
  id: 'stay-one', householdId: 'household', householdDisplayId: 'HH-00001', householdName: 'Reyes Household',
  evacuationCenterId: center.id, evacuationCenter: center.name, status: 'checked_in',
  memberIds: ['member-one'], memberNames: ['Ana Reyes'], recordedAt: 100,
  householdRoster: {
    id: 'household', displayId: 'HH-00001', name: 'Reyes Household', head: 'Ana Reyes',
    barangayId: 'barangay_borol_1st', totalMembers: 3, checkedInCount: 2,
    members: [
      { id: 'member-one', name: 'Ana Reyes', relationship: 'Head', status: 'Checked In', centerId: 'center-a', centerName: 'Center A', checkedInAt: 100, checkedOutAt: null, history: [] },
      { id: 'member-two', name: 'Luis Reyes', relationship: 'Member', status: 'Checked In', centerId: 'center-b', centerName: 'Center B', checkedInAt: 120, checkedOutAt: null, history: [] },
      { id: 'member-three', name: 'Tala Reyes', relationship: 'Member', status: 'Checked Out', centerId: 'center-a', centerName: 'Center A', checkedInAt: 50, checkedOutAt: 90,
        history: [{ recordId: 'stay-three', centerId: 'center-a', centerName: 'Center A', checkedInAt: 50, checkedOutAt: 90, active: false }] },
    ],
  },
};
const preview = { householdId: record.householdId, confirmation: 'server-confirmation', members: [
  { memberId: 'member-one', name: 'Ana Reyes', centerId: 'center-a', centerName: 'Center A' },
  { memberId: 'member-two', name: 'Luis Reyes', centerId: 'center-b', centerName: 'Center B' },
] };

function monitoringHarness() {
  const state = new Map<string, any[]>();
  const mounted = new Set<string>();
  let renderKey = '', cursor = 0;
  const alerts: string[] = [];
  const calls: unknown[][] = [];
  let resolveCheckout: (result: unknown) => void = () => {};
  const checkoutRequest = new Promise(resolve => { resolveCheckout = resolve; });
  const element = (type: unknown, props: any, key?: string) => ({ type, props, key });
  const theme: any = new Proxy({}, { get: () => theme });
  const exported: any = {};
  const source = readFileSync(new URL('../app/official/evacuation.tsx', import.meta.url), 'utf8');
  const code = ts.transpileModule(source + '\nexport { EvacuationMonitoring, CenterCard, HouseholdCard, HouseholdCheckoutDialog };', { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  const imports: Record<string, unknown> = {
    react: {
      useState: (initial: any) => {
        const slots = state.get(renderKey)!;
        const index = cursor++;
        if (!(index in slots)) slots[index] = initial;
        return [slots[index], (value: any) => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
      },
      useRef: (current: any) => {
        const slots = state.get(renderKey)!;
        return slots[cursor++] ?? (slots[cursor - 1] = { current });
      },
      useMemo: (calculate: () => unknown) => calculate(),
      useEffect: (effect: () => unknown) => { if (!mounted.has(renderKey)) effect(); },
    },
    'react/jsx-runtime': { jsx: element, jsxs: element },
    'react-native': {
      View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView', Modal: 'Modal',
      Alert: { alert: (message: string) => alerts.push(message) }, StyleSheet: { create: (value: unknown) => value },
    },
    '@/components/common/LocalizedText': { LocalizedText: 'Text' },
    '@/components/household/MemberAttendanceRow': { MemberAttendanceRow: 'MemberAttendanceRow' },
    '@/components/buttons/TextButton': { TextButton: 'TextButton' },
    '@/components/buttons/PrimaryButton': { PrimaryButton: 'PrimaryButton' },
    '@/theme': { colors: theme, typography: theme, spacing: theme, radius: theme, fontFamily: theme },
    '@/services/evacuationCenterMetrics': centerMetrics,
    '@/services/activeHouseholds': { activeHouseholdsAtCenter, attendanceCheckoutHistory },
    '@/services/reportPresentation': { reportBarangayLabel },
    '@/services/checkinCenterDirectory': { normalizeCenterBarangay: (value: string) => value },
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'bo', role: 'BARANGAY_OFFICIAL', barangayId: center.barangay } }) },
    '@/contexts/LanguageContext': { useLanguage: () => ({ t: (value: string) => value }) },
    '@/contexts/EvacuationCheckinsContext': { useEvacuationCheckins: () => ({ checkins: [record], recent: [], checkinsToday: 1 }) },
    '@/services/operationalCache': { watchAttendanceCenters: (next: (value: unknown[]) => void) => { next([center]); return () => {}; } },
    '@/services/attendance': {
      previewHouseholdCheckout: async (...args: unknown[]) => { calls.push(['GET', ...args]); return preview; },
      checkoutHousehold: (...args: unknown[]) => { calls.push(['POST', ...args]); return checkoutRequest; },
    },
  };
  vm.runInNewContext(code, { exports: exported, require: (name: string) => imports[name] ?? {} });
  const elements = (node: any): any[] => Array.isArray(node) ? node.flatMap(elements)
    : node?.props ? [node, ...elements(node.props.children)] : [];
  const render = (component: string, props = {}, key = component) => {
    renderKey = key;
    if (!state.has(renderKey)) state.set(renderKey, []);
    cursor = 0;
    const nodes = elements(exported[component](props));
    mounted.add(renderKey);
    return nodes;
  };
  return { render, exported, calls, resolveCheckout, alerts };
}

test('center rosters use independently expandable household cards with scoped individual checkout', () => {
  const h = monitoringHarness();
  const households = activeHouseholdsAtCenter([record, { ...record, id: 'different', householdId: 'different', householdRoster: null }], center.id);
  const calls: string[][] = [];
  const props = { center, households, busy: false, onCheckout: (recordId: string, memberId: string) => calls.push([recordId, memberId]) };
  let nodes = h.render('CenterCard', props);
  assert(!nodes.some(node => node.type === h.exported.HouseholdCard));
  nodes.find(node => node.type === 'Pressable').props.onPress();
  nodes = h.render('CenterCard', props);
  const cards = nodes.filter(node => node.type === h.exported.HouseholdCard);
  assert.deepEqual(cards.map(node => node.key), ['household', 'different']);
  assert(!nodes.some(node => [center.address, center.description, center.contactNumber].includes(node.props.children)));
  let first = h.render('HouseholdCard', cards[0].props, 'first');
  assert(!first.some(node => node.type === 'MemberAttendanceRow'));
  assert(JSON.stringify(first).includes('Borol 1st'));
  first.find(node => node.type === 'Pressable').props.onPress();
  first = h.render('HouseholdCard', cards[0].props, 'first');
  const members = first.filter(node => node.type === 'MemberAttendanceRow');
  assert.deepEqual(members.map(node => node.props.member.centerName), ['Center A', 'Center B', 'Center A']);
  assert.equal(members[2].props.member.history[0].checkedOutAt, 90);
  assert.equal(members[1].props.onCheckout, undefined);
  members[0].props.onCheckout();
  assert.deepEqual(calls, [['stay-one', 'member-one']]);
  assert(h.render('HouseholdCard', { ...cards[0].props, busy: true }, 'first').find(node => node.type === 'MemberAttendanceRow').props.disabled);
  assert(!h.render('HouseholdCard', cards[1].props, 'second').some(node => node.type === 'MemberAttendanceRow'));
  assert(h.render('CenterCard', { ...props, households: [] }).some(node => node.props.children === 'No households currently checked in.'));
});

test('household checkout uses a server preview, lists affected centers and submits once after confirmation', async () => {
  const h = monitoringHarness();
  h.render('EvacuationMonitoring');
  const screen = () => h.render('EvacuationMonitoring');
  const centerCard = screen().find(node => node.type === h.exported.CenterCard);
  const household = centerCard.props.households[0];
  await centerCard.props.onHouseholdCheckout(household);
  assert.deepEqual(h.calls, [['GET', center.id, record.householdId]]);
  let dialog = screen().find(node => node.type === h.exported.HouseholdCheckoutDialog);
  const content = JSON.stringify(h.render('HouseholdCheckoutDialog', dialog.props));
  for (const name of ['Ana Reyes', 'Luis Reyes', 'Center A', 'Center B']) assert(content.includes(name));
  assert(!content.includes('Tala Reyes'));
  dialog.props.onCancel();
  assert(!screen().some(node => node.type === h.exported.HouseholdCheckoutDialog));
  await centerCard.props.onHouseholdCheckout(household);
  dialog = screen().find(node => node.type === h.exported.HouseholdCheckoutDialog);
  const done = dialog.props.onConfirm();
  await dialog.props.onConfirm();
  assert.deepEqual(h.calls, [
    ['GET', center.id, record.householdId], ['GET', center.id, record.householdId],
    ['POST', center.id, record.householdId, preview.confirmation],
  ]);
  h.resolveCheckout({ status: 'checked_out', checkedOutCount: 2 });
  await done;
  assert(!screen().some(node => node.type === h.exported.HouseholdCheckoutDialog));
  assert.deepEqual(h.alerts, ['Household checked out']);
});
