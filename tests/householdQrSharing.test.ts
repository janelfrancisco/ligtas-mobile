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
    if ((name === 'expo-media-library' || name === 'expo-media-library/legacy') && !imports[name]) throw new Error('Native media module is unavailable in this Expo Go fixture');
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
    if (name === 'react-native') return { View: 'View', Pressable: 'Pressable', Modal: 'Modal', useWindowDimensions: () => ({ width: 320 }), StyleSheet: { create: (styles: unknown) => styles }, ...imports[name] as object };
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

function shareFixture(available = true, failShare = false, saveAllowed = true) {
  const writes: { uri: string; data: string; encoding: string }[] = [];
  const shares: { uri: string; options: Record<string, unknown> }[] = [];
  const downloads: string[] = [], permissions: any[] = [];
  const service = load('src/services/householdQrSharing.ts', {
    'expo-media-library': {
      requestPermissionsAsync: async (writeOnly: boolean) => { assert.equal(writeOnly, true); permissions.push('gallery'); return {granted:saveAllowed}; },
      Asset: { create: async (uri: string) => { downloads.push(uri); return {id:'saved-qr'}; } },
    },
    'expo-file-system': { Paths: {cache:'file:///cache/'}, File: class {
      uri: string; exists = false;
      constructor(base: string, name: string) { this.uri = base + name; }
      create() { this.exists = true; }
      write(data: string, options: {encoding:string}) { writes.push({uri:this.uri,data,...options}); }
      delete() { this.exists = false; }
    } },
    'expo-file-system/legacy': {
      StorageAccessFramework: {}, // Modern builds no longer expose these legacy native methods.
      cacheDirectory: 'file:///cache/', EncodingType: { Base64: 'base64' }, makeDirectoryAsync: async () => {},
      writeAsStringAsync: async (uri: string, data: string, options: { encoding: string }) => { writes.push({ uri, data, ...options }); },
    },
    'react-native': { Platform: { OS: 'android' } },
    'expo-sharing': {
      isAvailableAsync: async () => available,
      shareAsync: async (uri: string, options: Record<string, unknown>) => {
        if (failShare) throw new Error('Device share failed');
        shares.push({ uri, options });
      },
    },
    '@/services/readTimeout': { readWithTimeout: (value: unknown) => value },
  });
  return { service, writes, shares, downloads, permissions };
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

test('compact household overview keeps head controls, ordered sections and modal QR access for every member', () => {
  const household = { id: 'H-ABCDE12345', displayId: 'HH-00001', name: 'Fixture household', street: 'Fixture street',
    barangay: 'Wawa', contact: '09123456789', head: 'Head', createdBy: 'head', members: [
      { id: 'head', userId: 'head', name: 'Head', relationship: 'Head' },
      { id: 'manual', name: 'Manual person', relationship: 'Sibling' },
      { id: 'registered', userId: 'member', name: 'Resident', relationship: 'Child' },
    ] };
  let uid = 'head', cursor = 0, state: any[] = [];
  const { HouseholdDashboard, HouseholdQr, MembershipRequests, InfoRow, MemberRow, EditHouseholdModal } = load('src/screens/HouseholdScreen.tsx', {
    react: { useState: (initial: unknown) => { const i = cursor++; if (!(i in state)) state[i] = initial; return [state[i], (value: any) => { state[i] = typeof value === 'function' ? value(state[i]) : value; }]; }, useRef: (current: unknown) => ({ current }), useEffect: () => {} },
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: uid } }) },
    '@/services/validation': { householdQr },
    'react-native-qrcode-svg': { __esModule: true, default: 'QRCode' },
    'react-native-svg': { __esModule: true, default: 'Svg', G: 'G', Rect: 'Rect', Text: 'SvgText' },
    '@/components/buttons/PrimaryButton': { PrimaryButton: 'PrimaryButton' },
    '@/components/buttons/SecondaryButton': { SecondaryButton: 'SecondaryButton' },
  }, '\nexport { HouseholdDashboard, HouseholdQr, MembershipRequests, InfoRow, MemberRow, EditHouseholdModal };');
  for (uid of ['head', 'member']) {
    state = [];
    const render = (value = household) => { cursor = 0; return elements(HouseholdDashboard({ household: value })); };
    let tree = render();
    const sectionIndex = (title: string) => tree.findIndex(node => node.props.children === title);
    assert(sectionIndex('Household Members') < sectionIndex('Household QR Code'));
    assert(sectionIndex('Household QR Code') < sectionIndex('Household Information'));
    assert.equal(tree.some(node => node.type === HouseholdQr), false);
    assert.equal(tree.some(node => node.type === InfoRow), false);
    assert.equal(tree.some(node => node.props.title === 'Edit Household'), false);
    const edit = tree.find(node => node.props.accessibilityLabel === 'Edit Household');
    assert.equal(Boolean(edit), uid === 'head');
    const requests = tree.find(node => node.type === MembershipRequests);
    assert.equal(Boolean(requests), uid === 'head');
    if (requests) { assert.equal(requests.props.compact, true); assert(tree.indexOf(requests) < sectionIndex('Household Members')); }
    const rows = tree.filter(node => node.type === MemberRow);
    assert.equal(rows.length, 3);
    assert.equal(Boolean(rows[0].props.onManage), false);
    assert.equal(Boolean(rows[1].props.onManage), uid === 'head');
    assert.equal(Boolean(rows[2].props.onManage), false);
    assert.equal(tree.some(node => node.props.title === 'Add Household Member'), uid === 'head');
    if (edit) { edit.props.onPress(); assert(render().some(node => node.type === EditHouseholdModal)); }
    tree.find(node => node.props.accessibilityLabel === 'Show household QR')!.props.onPress();
    tree = render();
    const qr = tree.find(node => node.type === HouseholdQr)!;
    assert(qr.props.size <= 224); assert.ok(qr.props.imageRef);
    const image = elements(HouseholdQr(qr.props));
    assert(image.some(node => node.type === 'SvgText' && node.props.children === 'HH-00001'));
    const code = image.find(node => node.type === 'QRCode')!;
    assert.equal(parseHouseholdQr(code.props.value), household.id); assert.equal(code.props.quietZone, 12);
    assert.ok(tree.some(node => node.props.title === 'Share Household QR'));
    assert.ok(tree.some(node => node.props.title === 'Download QR'));
    tree.find(node => node.props.title === 'Close')!.props.onPress();
    assert.equal(render().some(node => node.type === HouseholdQr), false);
    render().find(node => node.props.title === 'Show QR Code')!.props.onPress();
    assert.ok(render().some(node => node.type === HouseholdQr));
    render().find(node => node.props.accessibilityLabel === 'Household Information')!.props.onPress();
    assert.deepEqual(render().filter(node => node.type === InfoRow).map(node => node.props.value), ['Fixture street, Wawa', household.contact, household.head]);
    assert.equal(render({ ...household, displayId: undefined as any }).find(node => node.type === HouseholdQr)!.props.reference, household.id);
  }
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

test('QR download saves directly to the gallery and handles denied permission', async () => {
  const { service, downloads, writes, permissions } = shareFixture();
  assert.equal(await service.downloadHouseholdQr({ toDataURL: (done: any) => done('qr-png') }, 'HH-00001'), true);
  assert.equal(downloads[0], 'file:///cache/LigTAS-HH-00001.png');
  assert.equal(writes[0].data, 'qr-png');
  assert.equal(permissions[0], 'gallery');
  const denied = shareFixture(true, false, false);
  await assert.rejects(denied.service.downloadHouseholdQr({ toDataURL: (done: any) => done('qr-png') }, 'HH-00001'), /Allow photo saving/);
  assert.equal(denied.downloads.length, 0); assert.equal(denied.writes.length, 0);
  await assert.rejects(service.downloadHouseholdQr(null, 'HH-00001'), /not ready/);
});
