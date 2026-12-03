import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { checkinCenterDirectory, normalizeCenterBarangay } from '../src/services/checkinCenterDirectory';

function harness(outcome: string | Error, status = 'OPEN', members = [{ id: 'original-member', name: 'Maria', relationship: 'Wife' }]) {
  const states: any[] = [], refs: any[] = [], alerts: any[] = [], calls: any[] = [];
  let cursor = 0, refCursor = 0, mounted = false;
  const center = { id: 'center', name: 'Center', barangay: 'borol_1st', status, capacity: 10, occupied: status === 'FULL' ? 10 : 0 };
  const jsx = (type: any, props: any) => ({ type, props });
  const imports: Record<string, any> = {
    react: { useState: (initial: any) => { const i = cursor++; if (!(i in states)) states[i] = initial; return [states[i], (value: any) => { states[i] = typeof value === 'function' ? value(states[i]) : value; }]; },
      useRef: (initial: any) => refs[refCursor++] ?? (refs[refCursor - 1] = { current: initial }),
      useMemo: (fn: any) => fn(), useCallback: (fn: any) => fn, useEffect: (fn: any) => { if (!mounted) fn(); } },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    'react-native': { Alert: { alert: (...args: any[]) => alerts.push(args) }, Pressable: 'Pressable', View: 'View', StyleSheet: { create: (value: any) => value } },
    '@/services/checkinCenterDirectory': { checkinCenterDirectory, normalizeCenterBarangay },
    '@/hooks/useDeviceLocation': { useDeviceLocation: () => ({ location: null, status: 'unavailable' }) },
    '@/contexts/AuthContext': { useAuth: () => ({ user: { role: 'BARANGAY_OFFICIAL', barangayId: 'borol_1st' } }) },
    '@/contexts/LanguageContext': { useLanguage: () => ({ t: (value: string) => value }) },
    '@/contexts/EvacuationCheckinsContext': { useEvacuationCheckins: () => ({ recordCheckin: async (body: any) => { calls.push(body); if (outcome instanceof Error) throw outcome; return { status: outcome }; } }) },
    '@/services/evacuationCenterMetrics': { centerStatusLabel: (value: string) => value },
    '@/services/operationalCache': { watchAttendanceCenters: (next: any) => { next([center]); return () => {}; } },
    '@/services/validation': { parseHouseholdQr: (value: string) => value },
    '@/services/attendance': { getAttendanceHousehold: async () => ({ id: 'H-ABCDE', name: 'Household', barangay: 'borol_2nd', members }) },
    '@/hooks/useAndroidBack': { useAndroidBack() {} },
    'expo-camera': { CameraView: 'Camera', useCameraPermissions: () => [{ granted: false }, () => {}] },
    'expo-crypto': {}, 'expo-router': { useFocusEffect() {} }, '@expo/vector-icons': { Ionicons: 'Icon' },
    '@/theme': { colors: { background: {}, text: {}, surface: {}, border: {}, neutral: {} }, spacing: {}, radius: {}, fontFamily: {}, typography: { styles: {} } },
  };
  for (const [path, name] of [['search/SearchBar', 'SearchBar'], ['buttons/ButtonBase', 'ButtonBase'], ['buttons/PrimaryButton', 'PrimaryButton'],
    ['common/LocalizedText', 'LocalizedText'], ['common/LocalizedTextInput', 'LocalizedTextInput'], ['layout/BarangayOfficialHeader', 'BarangayOfficialHeader'],
    ['layout/ScreenContainer', 'ScreenContainer'], ['common/SyncStatus', 'SyncStatus']]) imports['@/components/' + path] = { [name]: name };
  const output: any = {};
  const code = ts.transpileModule(readFileSync(new URL('../app/official/qr-scan.tsx', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInThisContext('(function(exports, require) {' + code + '\n})')(output, (name: string) => { assert.ok(name in imports, name); return imports[name]; });
  const flatten = (node: any): any[] => Array.isArray(node) ? node.flatMap(flatten) : node?.props ? [node, ...flatten(node.props.children)] : [];
  const render = () => { cursor = refCursor = 0; const nodes = flatten(output.default()); mounted = true; return nodes; };
  render();
  return { render, alerts, calls };
}
async function submit(h: ReturnType<typeof harness>) {
  const center = h.render().find(node => node.props.accessibilityLabel?.startsWith('Center,')); assert.equal(center.props.disabled, false); center.props.onPress();
  h.render().find(node => node.props.placeholder === 'e.g. H-10293').props.onChangeText('HH-00001');
  await h.render().find(node => node.props.title === 'Find Household').props.onPress();
  const member=h.render().find(node=>node.props.accessibilityRole==='checkbox');assert.equal(member.props.accessibilityState.checked,false);member.props.onPress();
  const button = h.render().find(node => node.props.title === 'Check In Household'); assert.equal(button.props.disabled, false); button.props.onPress();
  await h.alerts.at(-1)[2].find((button: any) => button.text === 'Confirm').onPress();
}
test('scanning a four-member household selects nobody automatically and submits only explicitly present members',async()=>{
 const h=harness('checked_in','OPEN',['one','two','three','four'].map(id=>({id,name:id,relationship:'Member'})));
 h.render().find(node=>node.props.accessibilityLabel?.startsWith('Center,')).props.onPress();
 h.render().find(node=>node.props.placeholder==='e.g. H-10293').props.onChangeText('HH-00001');await h.render().find(node=>node.props.title==='Find Household').props.onPress();
 let boxes=h.render().filter(node=>node.props.accessibilityRole==='checkbox');assert.equal(boxes.length,4);assert.ok(boxes.every(node=>node.props.accessibilityState.checked===false));
 boxes[0].props.onPress();h.render().filter(node=>node.props.accessibilityRole==='checkbox')[2].props.onPress();
 h.render().find(node=>node.props.title==='Check In Household').props.onPress();await h.alerts.at(-1)[2].find((button:any)=>button.text==='Confirm').onPress();
 assert.deepEqual(h.calls[0].memberIds,['one','three']);
});
test('QR confirmation distinguishes new, duplicate, queued and failed check-ins without changing member IDs', async () => {
  for (const [status, title] of [['checked_in', 'Attendance saved.'], ['already_checked_in', 'Already checked in'], ['already_processed', 'Attendance already processed'], ['queued', 'Pending upload']]) {
    const h = harness(status); await submit(h);
    assert.ok(h.render().some(node => node.props.children === title));
    assert.deepEqual(h.calls[0].memberIds, ['original-member']);
  }
  const h = harness(new Error('Authorization rejected')); await submit(h);
  assert.ok(h.render().some(node => node.props.title === 'Check In Household'));
  assert.ok(!h.render().some(node => node.props.children === 'Attendance saved.'));
});
test('full centers still allow QR scans for authoritative duplicate recognition', async () => {
  const h = harness('already_checked_in', 'FULL'); await submit(h);
  assert.ok(h.render().some(node => node.props.children === 'Already checked in'));
});
