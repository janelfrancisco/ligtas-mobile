import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { householdQr, parseHouseholdQr } from '../src/services/validation';
import { translateText } from '../src/i18n/translations';

type Element = { type: unknown; props: Record<string, any> };
const jsx = (type: unknown, props: Element['props']) => ({ type, props });
const theme = { colors: { text: {}, background: {}, surface: {}, border: {}, neutral: {}, primary: '#2563EB' }, radius: {}, spacing: {}, typography: { styles: {} }, fontFamily: {} };

function load(file: string, imports: Record<string, unknown>, expose = '') {
  const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  const code = ts.transpileModule(source + expose, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  const exports: Record<string, any> = {};
  vm.runInNewContext(code, { exports, Error, Promise, require: (name: string) => {
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
    if (name === 'react-native') return { View: 'View', Pressable: 'Pressable', Modal: 'Modal', useWindowDimensions: () => ({ width: 320 }), StyleSheet: { create: (styles: unknown) => styles } };
    if (name === '@/components/common/LocalizedText') return { LocalizedText: 'Text' };
    if (name === '@/contexts/LanguageContext') return { useLanguage: () => ({ t: (value: string) => value }) };
    if (name === '@/theme') return theme;
    return imports[name] ?? {};
  } });
  return exports;
}

function elements(node: any): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node?.props) return [];
  return [node, ...elements(node.props.children)];
}

function shareFixture(available = true, failShare = false) {
  const writes: { uri: string; data: string; encoding: string }[] = [];
  const shares: { uri: string; options: Record<string, unknown> }[] = [];
  const service = load('src/services/householdQrSharing.ts', {
    'expo-file-system/legacy': {
      cacheDirectory: 'file:///cache/', EncodingType: { Base64: 'base64' }, makeDirectoryAsync: async () => {},
      writeAsStringAsync: async (uri: string, data: string, options: { encoding: string }) => { writes.push({ uri, data, ...options }); },
    },
    'expo-sharing': {
      isAvailableAsync: async () => available,
      shareAsync: async (uri: string, options: Record<string, unknown>) => {
        if (failShare) throw new Error('Device share failed');
        shares.push({ uri, options });
      },
    },
    '@/services/readTimeout': { readWithTimeout: (value: unknown) => value },
  });
  return { service, writes, shares };
}

test('household sharing writes the rendered PNG and preserves its public reference in the file and share title', async () => {
  const { service, writes, shares } = shareFixture();
  await service.shareHouseholdQr({ toDataURL: (done: (value: string) => void) => done('rendered-png-base64') }, 'HH-00001', 'Share Household QR');
  assert.equal(writes[0].uri, 'file:///cache/household-qr/LigTAS-HH-00001.png');
  assert.equal(writes[0].data, 'rendered-png-base64');
  assert.equal(writes[0].encoding, 'base64');
  assert.equal(shares[0].uri, writes[0].uri);
  assert.equal(shares[0].options.mimeType, 'image/png');
  assert.match(String(shares[0].options.dialogTitle), /HH-00001/);
});

test('unavailable sharing, failed image export and native errors are surfaced without sharing text', async () => {
  const unavailable = shareFixture(false);
  await assert.rejects(unavailable.service.shareHouseholdQr({}, 'HH-00001', 'Share'), /unavailable/);
  assert.equal(unavailable.writes.length, 0);
  const failed = shareFixture();
  await assert.rejects(failed.service.shareHouseholdQr({ toDataURL: (done: (value: string) => void) => done('') }, 'HH-00001', 'Share'), /Unable to create/);
  assert.equal(failed.shares.length, 0);
  const native = shareFixture(true, true);
  await assert.rejects(native.service.shareHouseholdQr({ toDataURL: (done: (value: string) => void) => done('png') }, 'HH-00001', 'Share'), /Device share failed/);
});

test('the dashboard retains its household sections, labelled QR, enlarge action and head request review', () => {
  const household = { id: 'H-ABCDE12345', displayId: 'HH-00001', name: 'Fixture household', street: 'Fixture street',
    barangay: 'Wawa', contact: '09123456789', head: 'Head', createdBy: 'head', members: [{ id: 'head', name: 'Head', relationship: 'Head' }] };
  let uid = 'head';
  const selections: unknown[] = [];
  const { HouseholdDashboard, HouseholdQr, MembershipRequests, InfoRow } = load('src/screens/HouseholdScreen.tsx', {
    react: { useState: (value: unknown) => [Array.isArray(value) ? [{ id: 'request', name: 'Applicant', relationship: 'Sibling', status: 'Pending' }] : value, (next: unknown) => selections.push(next)], useRef: (current: unknown) => ({ current }), useEffect: () => {} },
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: uid } }) },
    '@/services/validation': { householdQr },
    'react-native-qrcode-svg': { __esModule: true, default: 'QRCode' },
    'react-native-svg': { __esModule: true, default: 'Svg', G: 'G', Rect: 'Rect', Text: 'SvgText' },
    '@/components/buttons/PrimaryButton': { PrimaryButton: 'PrimaryButton' },
  }, '\nexport { HouseholdDashboard, HouseholdQr, MembershipRequests, InfoRow };');
  for (uid of ['head', 'member']) {
    const nodes = elements(HouseholdDashboard({ household }));
    const labels = nodes.map((node) => node.props.children);
    for (const section of ['Household QR Code', 'Household Members', 'Household Information', 'Enlarge QR Code']) assert(labels.includes(section));
    assert(labels.flat().includes('HH-00001'));
    assert.equal(nodes.some((node) => node.type === MembershipRequests), uid === 'head');
    const addIndex = nodes.findIndex(node => node.props.title === 'Add Household Member');
    assert.equal(addIndex >= 0, uid === 'head');
    if (uid === 'head') {
      assert(addIndex > nodes.findIndex(node => node.props.children === 'Household Members'));
      nodes[addIndex].props.onPress();
      assert.equal(selections.at(-1), true);
    }
    assert(nodes.some((node) => node.props.title === 'Share Household QR'));
    const details = nodes.filter((node) => node.type === InfoRow).map((node) => node.props.value);
    assert.deepEqual(details, ['Fixture street, Wawa', household.contact, household.head]);
    const qr = nodes.find((node) => node.type === HouseholdQr)!;
    const image = elements(HouseholdQr(qr.props));
    assert(image.some((node) => node.type === 'SvgText' && node.props.children === 'HH-00001'));
    const code = image.find((node) => node.type === 'QRCode')!;
    assert.equal(parseHouseholdQr(code.props.value), household.id);
    assert.equal(code.props.quietZone, 12);
    const enlarged = nodes.filter((node) => node.type === HouseholdQr)[1];
    assert(enlarged.props.size <= 224);
  }
  const requestButtons = elements(MembershipRequests({ householdId: household.id })).map((node) => node.props.title);
  assert(requestButtons.includes('Approve'));
  assert(requestButtons.includes('Reject'));
  const legacy = elements(HouseholdDashboard({ household: { ...household, displayId: undefined } }));
  assert(legacy.some(node => Array.isArray(node.props.children) && node.props.children.includes(household.id)));
  assert.equal(legacy.find(node => node.type === HouseholdQr)!.props.reference, household.id);
});

test('Remove clears only endpoint B for the shared Flooding and Road Update map picker', () => {
  let result: any;
  const location = { address: 'Fixture road', latitude: 14.81, longitude: 120.91, selectedRoadId: 'road-1', endPoint: { latitude: 14.811, longitude: 120.911 } };
  const { ReportLocationPicker } = load('src/components/reports/ReportLocationPicker.tsx', {
    react: { useState: (value: unknown) => [value, () => {}], useRef: (current: unknown) => ({ current }),
      useCallback: (callback: unknown) => callback, useMemo: (compute: () => unknown) => compute(), useEffect: () => {} },
    '@/services/reportLocations': { hasReportPoint: () => true, hasValidReportLocation: () => true, localLocationSuggestions: () => [], mergeLocationSuggestions: () => [] },
  });
  const nodes = elements(ReportLocationPicker({ value: location, onChange: (next: unknown) => { result = next; } }));
  const remove = nodes.find((node) => node.type === 'Pressable' && elements(node).some((child) => child.props.children === 'Remove'))!;
  remove.props.onPress();
  assert.equal(result.endPoint, undefined);
  for (const field of ['latitude', 'longitude', 'address', 'selectedRoadId']) assert.equal(result[field], location[field as keyof typeof location]);
  assert.equal(translateText('Remove', 'English'), 'Remove');
  assert.equal(translateText('Remove', 'Filipino'), 'Alisin');
});
