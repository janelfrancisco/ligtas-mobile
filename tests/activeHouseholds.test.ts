import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { activeHouseholdsAtCenter, attendanceCheckoutHistory, householdAttendanceGroups, type ActiveHousehold } from '../src/services/activeHouseholds';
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
  const dialogs: any[][] = [];
  const calls: unknown[][] = [];
  let resolveClear: (result: unknown) => void = () => {};
  let rejectClear: (error: Error) => void = () => {};
  const clearRequest = new Promise((resolve, reject) => { resolveClear = resolve; rejectClear = reject; });
  let resolveCheckout: (result: unknown) => void = () => {};
  const checkoutRequest = new Promise(resolve => { resolveCheckout = resolve; });
  const element = (type: unknown, props: any, key?: string) => ({ type, props, key });
  const theme: any = new Proxy({}, { get: () => theme });
  const exported: any = {};
  const source = readFileSync(new URL('../app/official/evacuation.tsx', import.meta.url), 'utf8');
  const code = ts.transpileModule(source + '\nexport { EvacuationMonitoring, CenterCard, HouseholdCard, HouseholdCheckoutDialog, ClearCenterDialog };', { compilerOptions: {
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
      Alert: { alert: (...args: any[]) => { alerts.push(args[0]); dialogs.push(args); } }, StyleSheet: { create: (value: unknown) => value },
    },
    '@/components/common/LocalizedText': { LocalizedText: 'Text' },
    '@/components/household/MemberAttendanceRow': { MemberAttendanceRow: 'MemberAttendanceRow' },
    '@/components/buttons/TextButton': { TextButton: 'TextButton' },
    '@/components/buttons/PrimaryButton': { PrimaryButton: 'PrimaryButton' },
    '@/theme': { colors: theme, typography: theme, spacing: theme, radius: theme, fontFamily: theme },
    '@/services/evacuationCenterMetrics': centerMetrics,
    '@/services/activeHouseholds': { activeHouseholdsAtCenter, attendanceCheckoutHistory, householdAttendanceGroups },
    '@/services/reportPresentation': { reportBarangayLabel },
    '@/services/checkinCenterDirectory': { normalizeCenterBarangay: (value: string) => value },
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'bo', role: 'BARANGAY_OFFICIAL', barangayId: center.barangay } }) },
    '@/contexts/LanguageContext': { useLanguage: () => ({ t: (value: string) => value }) },
    '@/contexts/EvacuationCheckinsContext': { useEvacuationCheckins: () => ({ checkins: [record], recent: [], checkinsToday: 1, retry() {} }) },
    '@/services/operationalCache': { watchAttendanceCenters: (next: (value: unknown[]) => void) => { next([center]); return () => {}; } },
    '@/services/attendance': {
      previewClearEvacuationCenter: async (centerId: string) => { calls.push(['CLEAR GET', centerId]); return { centerId, centerName: 'Center A', householdCount: 2, memberCount: 3, confirmation: 'a'.repeat(64) }; },
      clearEvacuationCenter: (preview: unknown) => { calls.push(['CLEAR POST', preview]); return clearRequest; },
      previewHouseholdCheckout: async (...args: unknown[]) => { calls.push(['GET', ...args]); return preview; },
      checkoutAttendance: (...args: unknown[]) => { calls.push(['POST', ...args]); return checkoutRequest; },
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
  return { render, exported, calls, resolveCheckout, alerts, dialogs, resolveClear, rejectClear };
}

test('center rosters use independently expandable household cards with scoped individual checkout', () => {
  const h = monitoringHarness();
  const households = activeHouseholdsAtCenter([record, { ...record, id: 'different', householdId: 'different', householdRoster: null }], center.id);
  const calls: string[][] = [];
  const props = { center, households, busy: false, onCheckout: (recordId: string, memberId: string) => calls.push([recordId, memberId]), onSelectedCheckout: async () => true };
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
  assert.deepEqual(members.map(node => node.props.member.centerName), ['Center A', 'Center B']);
  first.find(node => node.props.title === 'Other Members and History').props.onPress();
  const historyRows = h.render('HouseholdCard', cards[0].props, 'first').filter(node => node.type === 'MemberAttendanceRow');
  assert.equal(historyRows[2].props.member.history[0].checkedOutAt, 90);
  assert.equal(members[1].props.onCheckout, undefined);
  assert.equal(members[0].props.selectable, true);
  assert.equal(members[1].props.informational, true);
  assert.equal(members[1].props.onToggle, undefined);
  members[0].props.onToggle();
  assert(h.render('HouseholdCard', cards[0].props, 'first').find(node => node.type === 'MemberAttendanceRow').props.selected);
  assert(h.render('HouseholdCard', { ...cards[0].props, busy: true }, 'first').find(node => node.type === 'MemberAttendanceRow').props.disabled);
  assert(!h.render('HouseholdCard', cards[1].props, 'second').some(node => node.type === 'MemberAttendanceRow'));
  assert(h.render('CenterCard', { ...props, households: [] }).some(node => node.props.children === 'No households currently checked in.'));
});

test('household checkout confirms only eligible current-center members and submits once', async () => {
  const h = monitoringHarness();
  h.render('EvacuationMonitoring');
  const screen = () => h.render('EvacuationMonitoring');
  const centerCard = screen().find(node => node.type === h.exported.CenterCard);
  const household = centerCard.props.households[0];
  await centerCard.props.onHouseholdCheckout(household);
  assert.deepEqual(h.calls, [['GET', center.id, record.householdId]]);
  let dialog = screen().find(node => node.type === h.exported.HouseholdCheckoutDialog);
  const content = JSON.stringify(h.render('HouseholdCheckoutDialog', dialog.props));
  for (const name of ['Ana Reyes', 'Center A']) assert(content.includes(name));
  for (const name of ['Luis Reyes', 'Center B']) assert(!content.includes(name));
  assert(!content.includes('Tala Reyes'));
  dialog.props.onCancel();
  assert(!screen().some(node => node.type === h.exported.HouseholdCheckoutDialog));
  await centerCard.props.onHouseholdCheckout(household);
  dialog = screen().find(node => node.type === h.exported.HouseholdCheckoutDialog);
  const done = dialog.props.onConfirm();
  await dialog.props.onConfirm();
  assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [
    ['GET', center.id, record.householdId], ['GET', center.id, record.householdId],
    ['POST', 'stay-one', center.id, ['member-one']],
  ]);
  h.resolveCheckout({ status: 'checked_out', checkedOutCount: 2 });
  await done;
  assert(!screen().some(node => node.type === h.exported.HouseholdCheckoutDialog));
  assert.deepEqual(h.alerts, ['Checkout complete']);
});

test('household selection stays center scoped, supports mixed state, and survives failed checkout', async () => {
  const h = monitoringHarness();
  const household = activeHouseholdsAtCenter([record, { ...record, id: 'stay-four', memberIds: ['member-four'], memberNames: ['Fourth'] }], center.id)[0];
  const requests: any[] = [];
  let succeeds = false;
  const props = { center, household, busy: false, onCheckout() {}, onSelectedCheckout: async (...args: any[]) => { requests.push(args); return succeeds; } };
  const render = () => h.render('HouseholdCard', props);
  render().find(node => node.type === 'Pressable').props.onPress();
  let view = render();
  assert.equal(view.filter(node => node.type === 'MemberAttendanceRow' && node.props.selected).length, 0);
  assert.equal(view.find(node => node.props.accessibilityRole === 'checkbox').props.accessibilityState.checked, false);
  assert(!view.some(node => node.props.title === 'Check Out Selected'));
  assert(view.some(node => node.props.children === 'Select All Checked-In Members'));
  view.find(node => node.type === 'MemberAttendanceRow' && node.props.member.id === 'member-one').props.onToggle();
  view = render();
  assert.equal(view.find(node => node.props.accessibilityRole === 'checkbox').props.accessibilityState.checked, 'mixed');
  view.find(node => node.props.accessibilityRole === 'checkbox').props.onPress();
  view = render();
  assert.equal(view.find(node => node.props.accessibilityRole === 'checkbox').props.accessibilityState.checked, true);
  assert.equal(view.filter(node => node.type === 'MemberAttendanceRow' && node.props.selected).length, 2);
  view.find(node => node.props.title === 'Check Out Selected').props.onPress();
  const dialog = h.dialogs.at(-1)!;
  assert(dialog[1].includes('2 members'));
  assert(dialog[1].includes('Ana Reyes'));
  assert(!dialog[1].includes('Luis Reyes'));
  await dialog[2][1].onPress();
  assert.equal(render().filter(node => node.type === 'MemberAttendanceRow' && node.props.selected).length, 2);
  assert.equal(requests[0][0], 'center-a');
  assert.deepEqual(Array.from(requests[0][1], (member: any) => member.id), ['member-one', 'member-four']);
  succeeds = true;
  await dialog[2][1].onPress();
  assert.equal(render().filter(node => node.type === 'MemberAttendanceRow' && node.props.selected).length, 0);
});

test('selection survives card interactions and removes checked-out members without selecting new arrivals', () => {
  const h = monitoringHarness();
  const household = activeHouseholdsAtCenter([record], center.id)[0];
  const props = { center, household, busy: false, onCheckout() {}, onSelectedCheckout: async () => true };
  const render = () => h.render('HouseholdCard', props);
  render().find(node => node.type === 'Pressable').props.onPress();
  render().find(node => node.type === 'MemberAttendanceRow').props.onToggle();
  render().find(node => node.type === 'Pressable').props.onPress();
  render().find(node => node.type === 'Pressable').props.onPress();
  assert.equal(render().find(node => node.type === 'MemberAttendanceRow').props.selected, true);
  props.household = { ...household, members: [] };
  render();
  assert(!render().some(node => node.props.title === 'Check Out Selected'));
  props.household = household;
  render();
  assert.equal(render().find(node => node.type === 'MemberAttendanceRow').props.selected, false);
  const selectAll = render().find(node => node.props.accessibilityRole === 'checkbox');
  selectAll.props.onPress();
  assert.equal(render().find(node => node.props.accessibilityRole === 'checkbox').props.accessibilityState.checked, true);
  render().find(node => node.props.accessibilityRole === 'checkbox').props.onPress();
  assert.equal(render().find(node => node.props.accessibilityRole === 'checkbox').props.accessibilityState.checked, false);
});

test('three-center household counts and selection follow active members, never historical duplicates', () => {
  const roster = { ...record.householdRoster!, totalMembers: 3, checkedInCount: 3, members: ['a', 'b', 'c'].map((id, index) => ({
    id, name: 'Member ' + id, relationship: 'Member', status: 'Checked In' as const, centerId: 'center-' + id,
    centerName: 'Center ' + id.toUpperCase(), checkedInAt: 100, checkedOutAt: null,
    history: [{ recordId: 'stay-' + id, centerId: 'center-' + id, centerName: 'Center ' + id, checkedInAt: 100, checkedOutAt: null, active: true }],
  })) };
  const records = roster.members.map(member => ({ ...record, id: 'stay-' + member.id, evacuationCenterId: member.centerId,
    evacuationCenter: member.centerName, memberIds: [member.id], memberNames: [member.name], householdRoster: roster }));
  const old = { ...records[0], id: 'old', status: 'checked_out', checkedOutAt: 50 };
  for (const id of ['a', 'b', 'c']) {
    const household = activeHouseholdsAtCenter([...records, old, records[0]], 'center-' + id)[0];
    const groups = householdAttendanceGroups(household, 'center-' + id);
    assert.equal(groups.current.length, 1);
    assert.equal(groups.other.length, 2);
    assert.equal(groups.totalEvacuated, 3);
    assert.equal(groups.totalMembers, 3);
    const h = monitoringHarness();
    const props = { center: { ...center, id: 'center-' + id }, household, busy: false, onCheckout() {}, onSelectedCheckout: async () => true };
    h.render('HouseholdCard', props).find(node => node.type === 'Pressable').props.onPress();
    const rows = h.render('HouseholdCard', props).filter(node => node.type === 'MemberAttendanceRow');
    assert.equal(rows.filter(node => node.props.selectable).length, 1);
    assert.equal(rows.find(node => node.props.selectable).props.member.id, id);
    assert(rows.filter(node => node.props.informational).every(node => !node.props.onToggle));
  }
  const updatedRoster = { ...roster, members: roster.members.map(member => member.id === 'a' ? { ...member, status: 'Checked Out' as const, checkedOutAt: 200 } : member) };
  const updated = records.map(row => ({ ...row, status: row.id === 'stay-a' ? 'checked_out' : 'checked_in', householdRoster: updatedRoster }));
  const household = activeHouseholdsAtCenter(updated, 'center-a')[0];
  const groups = householdAttendanceGroups(household, 'center-a');
  assert.equal(groups.current.length, 0);
  assert.equal(groups.other.length, 2);
  assert.equal(groups.totalEvacuated, 2);
  assert.equal(groups.inactive[0].id, 'a');
  assert.equal(groups.inactive[0].history.length, 1);
});

test('missing rosters report unknown cross-center totals instead of false zero counts', () => {
  const household = activeHouseholdsAtCenter([{ ...record, householdRoster: null }], center.id)[0];
  const groups = householdAttendanceGroups(household, center.id);
  assert.equal(groups.current.length, 1);
  assert.equal(groups.totalEvacuated, null);
  assert.equal(groups.totalMembers, null);
});

test('attendance summary exists only while unique active members are at other centers', () => {
  const h = monitoringHarness();
  const base = record.householdRoster!;
  const sameCenter = { ...base, members: base.members.map(member => member.id === 'member-two' ? { ...member, centerId: center.id, centerName: center.name } : member) };
  const records = [{ ...record, memberIds: ['member-one', 'member-two'], memberNames: ['Ana Reyes', 'Luis Reyes'], householdRoster: sameCenter }];
  const props = { center, household: activeHouseholdsAtCenter(records, center.id)[0], busy: false, onCheckout() {} };
  const render = () => h.render('HouseholdCard', props);
  const summary = () => render().find(node => node.type === 'View' && node.props.children?.some?.((child: any) => child?.props?.children === 'HOUSEHOLD ATTENDANCE'));
  assert.equal(summary(), undefined);
  render().find(node => node.type === 'Pressable').props.onPress();
  assert.equal(summary(), undefined);
  props.household = activeHouseholdsAtCenter([record, record], center.id)[0];
  let container = summary();
  assert(container);
  const counts = container.props.children.slice(1).map((line: any) => line.props.children[1].props.children);
  assert.deepEqual(Array.from(counts).slice(0, 2), [1, 1]);
  assert.deepEqual(Array.from(counts[2]), [2, ' of 3']);
  props.household = { ...props.household, members: [], roster: { ...base, members: base.members.map(member => member.id === 'member-one' ? { ...member, status: 'Checked Out', checkedOutAt: 200 } : member) } };
  container = summary();
  assert(container);
  assert.equal(container.props.children[1].props.children[1].props.children, 0);
  assert.equal(container.props.children[2].props.children[1].props.children, 1);
  props.household = { ...props.household, roster: { ...base, members: base.members.map(member => ({ ...member, status: 'Checked Out', checkedOutAt: 200 })) } };
  assert.equal(summary(), undefined);
  assert.equal(householdAttendanceGroups(props.household, center.id).totalEvacuated, 0);
});

test('collapsed household cards offer center-scoped household checkout while member controls stay expanded', () => {
  const h = monitoringHarness();
  const household = activeHouseholdsAtCenter([record], center.id)[0];
  const checkedOut: string[] = [];
  const props = { center, household, busy: false, onCheckout() {}, onSelectedCheckout: async () => true, onHouseholdCheckout: (value: ActiveHousehold) => checkedOut.push(value.id) };
  const render = () => h.render('HouseholdCard', props);
  let view = render();
  assert(view.some(node => node.props.children === household.name));
  assert(view.some(node => node.props.children?.includes?.('HH-00001')));
  const checkout = view.find(node => node.props.title === 'Check Out Household at This Center');
  assert(checkout);
  checkout.props.onPress();
  assert.deepEqual(checkedOut, [household.id]);
  assert(!view.some(node => node.props.title === 'Check Out Selected'));
  assert(!view.some(node => node.props.accessibilityRole === 'checkbox'));
  assert(!view.some(node => node.props.title === 'View Members'));
  assert(!view.some(node => node.props.children === 'HOUSEHOLD ATTENDANCE'));
  assert(!view.some(node => node.type === 'MemberAttendanceRow'));
  assert(view.some(node => node.props.accessibilityLabel === 'View members of ' + household.name));
  view.find(node => node.type === 'Pressable').props.onPress();
  view = render();
  assert(view.some(node => node.props.title === 'Check Out Household at This Center'));
  assert(view.some(node => node.props.children === 'HOUSEHOLD ATTENDANCE'));
  assert(view.some(node => node.props.accessibilityRole === 'checkbox'));
  view.find(node => node.type === 'Pressable').props.onPress();
  assert(render().some(node => node.props.title === 'Check Out Household at This Center'));
  assert(!render().some(node => node.props.title === 'Check Out Selected'));
});

test('long same-center rosters remain collapsed by default and expose all member rows on expansion', () => {
  const h = monitoringHarness();
  const members = Array.from({ length: 60 }, (_, index) => ({ ...record.householdRoster!.members[0], id: 'member-' + index, name: 'Member ' + index }));
  const attendance = { ...record, memberIds: members.map(member => member.id), memberNames: members.map(member => member.name),
    householdRoster: { ...record.householdRoster!, members, totalMembers: 60, checkedInCount: 60 } };
  const props = { center, household: activeHouseholdsAtCenter([attendance], center.id)[0], busy: false, onCheckout() {}, onSelectedCheckout: async () => true };
  const render = () => h.render('HouseholdCard', props);
  assert(!render().some(node => node.type === 'MemberAttendanceRow'));
  render().find(node => node.type === 'Pressable').props.onPress();
  assert.equal(render().filter(node => node.type === 'MemberAttendanceRow').length, 60);
  assert(!render().some(node => node.type === 'ScrollView'));
  assert(!render().some(node => node.props.children === 'HOUSEHOLD ATTENDANCE'));
});

test('clear-center action appears only on expansion and confirmation uses authoritative counts', async () => {
  const h = monitoringHarness();
  const household = activeHouseholdsAtCenter([record], center.id)[0];
  const props = { center, households: [household], busy: false, onCheckout() {}, onClearCenter() {} };
  let view = h.render('CenterCard', props);
  assert(!view.some(node => node.props.title === 'Clear Evacuation Center'));
  view.find(node => node.type === 'Pressable').props.onPress();
  view = h.render('CenterCard', props);
  assert(view.some(node => node.props.title === 'Clear Evacuation Center'));
  assert(!h.render('CenterCard', { ...props, onClearCenter: undefined }).some(node => node.props.title === 'Clear Evacuation Center'));
  h.render('EvacuationMonitoring');
  const screen = () => h.render('EvacuationMonitoring');
  await screen().find(node => node.type === h.exported.CenterCard).props.onClearCenter();
  assert.deepEqual(h.calls, [['CLEAR GET', center.id]]);
  const dialog = screen().find(node => node.type === h.exported.ClearCenterDialog);
  const content = JSON.stringify(h.render('ClearCenterDialog', dialog.props));
  assert(content.includes('Center A'));
  assert.equal(dialog.props.preview.householdCount, 2);
  assert.equal(dialog.props.preview.memberCount, 3);
  dialog.props.onCancel();
  assert(!screen().some(node => node.type === h.exported.ClearCenterDialog));
  await screen().find(node => node.type === h.exported.CenterCard).props.onClearCenter();
  const confirming = screen().find(node => node.type === h.exported.ClearCenterDialog);
  const done = confirming.props.onConfirm();
  await confirming.props.onConfirm();
  assert.equal(h.calls.filter(call => call[0] === 'CLEAR POST').length, 1);
  h.resolveClear({ status: 'checked_out', checkedOutCount: 3, householdCount: 2 });
  await done;
  assert(!screen().some(node => node.type === h.exported.ClearCenterDialog));
  assert(h.alerts.includes('Evacuation center cleared'));
});

test('failed clear-center request retains confirmation for retry and reports the error', async () => {
  const h = monitoringHarness();
  h.render('EvacuationMonitoring');
  const screen = () => h.render('EvacuationMonitoring');
  await screen().find(node => node.type === h.exported.CenterCard).props.onClearCenter();
  const dialog = screen().find(node => node.type === h.exported.ClearCenterDialog);
  const done = dialog.props.onConfirm();
  h.rejectClear(new Error('Network unavailable'));
  await done;
  assert(screen().some(node => node.type === h.exported.ClearCenterDialog));
  assert(h.alerts.includes('Unable to check out'));
});
