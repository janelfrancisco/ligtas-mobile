import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { emergencyViewActive, INITIAL_EMERGENCY_VIEW_STATE, reduceEmergencyViewState } from '../src/services/emergencyModeState';
import * as emergencyState from '../src/services/emergencyModeState';
import * as registration from '../src/services/residentRegistration';
import { roadCauseValue } from '../src/services/roadCause';
import * as notificationPresentation from '../src/services/notificationPresentation';

const jsx = (type: unknown, props: any) => ({ type, props });
function load(file: string, imports: Record<string, unknown>, globals: Record<string, unknown> = {}, expose = '') {
  const exports: any = {};
  const code = ts.transpileModule(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8') + expose, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports, Set, Promise, JSON, ...globals, require: (name: string) => {
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
    if (name === '@/theme') return { colors: { text: {}, surface: {}, border: {}, background: {}, neutral: {}, danger: '#DC2626' }, spacing: {}, radius: {}, fontFamily: {}, typography: { styles: {} } };
    return imports[name] ?? {};
  } });
  return exports;
}
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
function nodes(tree: any): any[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  return tree?.props ? [tree, ...nodes(tree.props.children)] : [];
}

function renderHooks(file: string, imports: Record<string, unknown>, expose = '', runEffects = false) {
  const state: any[] = [], refs: any[] = [];
  let cursor = 0, refCursor = 0;
  const exported = load(file, { ...imports, react: {
    useState: (initial: any) => { const index = cursor++; if (!(index in state)) state[index] = initial;
      return [state[index], (value: any) => { state[index] = typeof value === 'function' ? value(state[index]) : value; }]; },
    useRef: (initial: any) => refs[refCursor++] ?? (refs[refCursor - 1] = { current: initial }), useEffect(callback: () => void) { if (runEffects) callback(); },
  }, 'react-native': { StyleSheet: { create: (value: any) => value }, View: 'View', Pressable: 'Pressable', TextInput: 'NativeInput', Keyboard: { dismiss() {} }, Platform: { OS: 'android' }, ...imports['react-native'] as object } }, {}, expose);
  return (name: string, props: any = {}) => { cursor = refCursor = 0; return nodes(exported[name](props)); };
}

test('resident alert taps mark the alert read and clear its badge-adjacent indicator', () => {
  const read = new Set<string>();
  let opened = '';
  const render = renderHooks('src/components/alerts/AlertCard.tsx', {
    './CompactAlertCard': { CompactAlertCard: 'Compact' },
    '@/contexts/NotificationsContext': { useNotifications: () => ({ isRead: (key: string) => read.has(key), markAsRead: (key: string) => read.add(key) }) },
  });
  const props = { id: 'alert-1', title: 'Alert', description: 'Full message', category: 'Critical', timestamp: 'Now', source: 'LGU', onPress: (alert: any) => { opened = alert.id; } };
  let card = render('AlertCard', props)[0];
  assert.equal(card.props.unread, true);
  card.props.onPress();
  card = render('AlertCard', props)[0];
  assert.equal(card.props.unread, false);
  assert.equal(opened, 'alert-1');
});

test('Android in-screen Back delegates when it has no prior step and removes its focused listener', () => {
  let handler: () => boolean = () => false;
  let cleanup: () => void = () => {};
  let removed = false, hasStep = true;
  const hook = load('src/hooks/useAndroidBack.ts', {
    react: { useCallback: (callback: any) => callback },
    'expo-router': { useFocusEffect: (callback: any) => { cleanup = callback(); } },
    'react-native': { BackHandler: { addEventListener: (event: string, callback: () => boolean) => {
      assert.equal(event, 'hardwareBackPress'); handler = callback; return { remove: () => { removed = true; } };
    } } },
  });
  hook.useAndroidBack(() => { if (!hasStep) return false; hasStep = false; return true; });
  assert.equal(handler(), true);
  assert.equal(handler(), false);
  cleanup(); assert.equal(removed, true);
});

test('a closed-app emergency notification waits for mode loading and opens only the current official emergency', async () => {
  for (const mode of [{ loading: true, active: null }, { loading: false, active: true }, { loading: false, active: false }]) {
    const routes: unknown[] = [];
    let modules = 0, channelSyncs = 0;
    const component = load('src/components/common/PushNotificationRouting.tsx', {
      react: { useEffect: (callback: () => void) => callback() },
      'expo-router': { useRootNavigationState: () => ({ key: 'root' }), router: { replace: (route: unknown) => routes.push(route) } },
      '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'resident', role: 'RESIDENT' }, initializing: false, hasSessionLogin: true }) },
      '@/contexts/EmergencyModeContext': { useEmergencyMode: () => mode },
      '@/services/notificationPresentation': notificationPresentation,
      '@/services/pushNotifications': { syncRegisteredNotificationChannels: async () => { channelSyncs++; }, notificationModule: async () => {
        modules++;
        return { addNotificationResponseReceivedListener: () => ({ remove() {} }), addPushTokenListener: () => ({ remove() {} }),
          getLastNotificationResponseAsync: async () => ({ notification: { request: { identifier: 'activation', content: { data: { userId: 'resident', kind: 'emergency', targetId: 'emergencyMode' } } } } }),
          clearLastNotificationResponseAsync: async () => {} };
      } },
    });
    component.PushNotificationRouting(); await flush();
    assert.equal(modules, mode.loading ? 0 : 1);
    assert.equal(channelSyncs, mode.loading ? 0 : 1);
    assert.deepEqual(routes, mode.active === true ? [{pathname:'/emergency/evacuation'}] : []);
  }
});

test('compact cards cap preview lines and retain a single tap action for full details', () => {
  let opened = false;
  const render = renderHooks('src/components/alerts/CompactAlertCard.tsx', { '@/components/common/LocalizedText': { LocalizedText: 'Text' } });
  const message = 'Very long alert. '.repeat(100);
  const tree = render('CompactAlertCard', { title: 'Flood warning', description: message, category: 'Critical', timestamp: 'Now', onPress: () => { opened = true; } });
  const preview = tree.find(node => node.props.children === message.trim());
  assert.equal(preview.props.numberOfLines, 2);
  const button = tree.find(node => node.props.accessibilityRole === 'button');
  assert.equal(tree.filter(node => node.props.onPress).length, 1);
  button.props.onPress(); assert.equal(opened, true);
});

test('Others opens an input and blocks road submission until the cause is specified', () => {
  const submitted: any[] = [];
  const render = renderHooks('src/components/reports/RoadReportForm.tsx', {
    '@/components/buttons/PrimaryButton': { PrimaryButton: 'PrimaryButton' },
    '@/components/common/LocalizedTextInput': { LocalizedTextInput: 'Input' },
    '@/services/roadCause': { roadCauseValue },
    '@/services/reportLocations': { hasReportPoint: () => true, hasValidReportLocation: () => true, reportLocationInput: () => ({ location: 'Wawa', latitude: 14.8, longitude: 120.9 }) },
  });
  const props = { onBack() {}, onSubmit: (payload: any) => submitted.push(payload) };
  const choose = (label: string, value: string) => render('RoadReportForm', props).find(node => node.props.label === label).props.onChange(value);
  choose('Road Status', 'Passable'); choose('Flooding Level', 'None'); choose('Cause', 'Others');
  let tree = render('RoadReportForm', props);
  tree.find(node => node.props.label === 'Description').props.onChangeText('Construction on road');
  tree = render('RoadReportForm', props);
  assert.equal(tree.find(node => node.type === 'PrimaryButton').props.disabled, true);
  tree.find(node => node.type === 'PrimaryButton').props.onPress(); assert.equal(submitted.length, 0);
  tree.find(node => node.props.label === 'Specify other cause').props.onChangeText('Construction equipment');
  tree = render('RoadReportForm', props);
  assert.equal(tree.find(node => node.type === 'PrimaryButton').props.disabled, false);
  tree.find(node => node.type === 'PrimaryButton').props.onPress();
  assert.equal(submitted[0].cause, 'Other: Construction equipment');
});

test('registration renders an invalid mobile number error beneath that field and never submits it', async () => {
  let submissions = 0;
  const render = renderHooks('src/screens/RegisterScreen.tsx', {
    '@/services/residentRegistration': registration,
    '@/contexts/AuthContext': { useAuth: () => ({ signUpResident: async () => { submissions++; } }) },
    'expo-router': { useRouter: () => ({}) },
    '@/components/inputs/InputField': { InputField: 'InputField' },
    '@/components/inputs/PasswordInput': { PasswordInput: 'PasswordInput' },
    '@/components/common/Checkbox': { Checkbox: 'Checkbox' },
    '@/components/buttons/PrimaryButton': { PrimaryButton: 'PrimaryButton' },
  });
  const update = (label: string, value: string) => render('default').find(node => node.props.label === label).props.onChangeText(value);
  update('Full Name', 'Juan Dela Cruz'); update('Email', 'juan@example.org');
  update('Password', 'Password123'); update('Confirm Password', 'Password123');
  update('Mobile Number', 'abc123');
  assert.equal(render('default').find(node => node.props.label === 'Mobile Number').props.value, '123');
  render('default').find(node => node.props.accessibilityLabel === 'Choose barangay').props.onPress();
  render('default').find(node => node.props.accessibilityRole === 'radio').props.onPress();
  render('default').find(node => node.type === 'Checkbox').props.onToggle();
  await render('default').find(node => node.type === 'PrimaryButton').props.onPress();
  const tree = render('default');
  const mobile = tree.find(node => node.props.label === 'Mobile Number');
  assert.match(mobile.props.errorMessage, /valid Philippine mobile/);
  assert.equal(tree.find(node => node.props.label === 'Confirm Password').props.errorMessage, undefined);
  assert.equal(submissions, 0);
  const field = renderHooks('src/components/inputs/InputField.tsx', {
    '@/contexts/LanguageContext': { useLanguage: () => ({ t: (text: string) => text }) },
    '@/components/common/LocalizedText': { LocalizedText: 'Text' },
  })('InputField', mobile.props);
  assert(field.some(node => Array.isArray(node.props.style) && node.props.style.some((style: any) => style?.borderColor === '#DC2626')));
  assert(field.some(node => node.props.children === mobile.props.errorMessage && node.props.accessibilityLiveRegion === 'polite'));
});

test('both household detail and member edits use authenticated snapshot-checked requests', async () => {
  const writes: any[] = [];
  const requests: any[] = [];
  const household = { id: 'H-ABCDE123', name: 'Home', street: 'Wawa', contact: '9123456789',
    members: [{ id: 'head', name: 'Juan', relationship: 'Head of Household' }] };
  const service = load('src/services/households.ts', {
    '@/services/firebase': { auth: { currentUser: { uid: 'owner', getIdToken: async () => 'fixture-token' } }, db: {} },
    '@/services/validation': { parseHouseholdQr: (id: string) => id, normalizePhone: (phone: string) => phone },
    'firebase/firestore': { doc: () => ({}), serverTimestamp: () => 'server-time',
      runTransaction: async (_db: any, callback: any) => callback({
        get: async () => ({ exists: () => true, data: () => ({ createdBy: 'owner' }) }),
        update: (_ref: any, data: any) => writes.push(data),
      }) },
  }, {
    process: { env: { EXPO_PUBLIC_API_URL: 'https://backend.example.org' } },
    AbortController, setTimeout, clearTimeout,
    fetch: async (url: string, options: any) => { requests.push({ url, options }); return { ok: true, json: async () => ({ data: { saved: true } }) }; },
  });
  await service.saveHouseholdWithMembers(household, { ...household, street: 'New street' });
  assert.equal(writes.length, 0);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].options.method, 'PATCH');
  assert.equal(JSON.parse(requests[0].options.body).street, 'New street');
  assert.deepEqual(JSON.parse(requests[0].options.body).expectedDetails, { name: 'Home', street: 'Wawa', contact: '9123456789' });
  await service.saveHouseholdWithMembers(household, { ...household, members: [...household.members, { id: 'child', name: 'Ana', relationship: 'Daughter' }] });
  assert.equal(writes.length, 0);
  assert.equal(requests[1].url, 'https://backend.example.org/households/H-ABCDE123/details');
  assert.equal(requests[1].options.headers.Authorization, 'Bearer fixture-token');
  const body = JSON.parse(requests[1].options.body);
  assert.deepEqual(body.expectedMembers, household.members);
  assert.equal(body.members.length, 2);
});

test('legacy members listed in memberUids display Registered and have no head edit/removal action', () => {
  const renderer = () => renderHooks('src/screens/HouseholdScreen.tsx', {
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'owner' } }) },
    '@/contexts/LanguageContext': { useLanguage: () => ({ t: (value: string) => value }) },
    '@/hooks/useAndroidBack': { useAndroidBack() {} },
    'react-native': { useWindowDimensions: () => ({ width: 400 }) },
  }, '\nexport { HouseholdDashboard, MemberRow, EditHouseholdModal };');
  const render = renderer();
  const household = { id: 'H-ABCDE', createdBy: 'owner', name: 'Home', street: 'Street', contact: '9123456789',
    memberUids: ['owner', 'legacy-account'], members: [
      { id: 'head', name: 'Head', relationship: 'Head', userId: 'owner' },
      { id: 'legacy-account', name: 'Legacy Registered', relationship: 'Wife' },
    ] };
  const row = render('HouseholdDashboard', { household }).find(node => node.props.member?.id === 'legacy-account');
  assert.ok(row);
  assert.equal(row.props.onManage, undefined);
  assert.ok(render('MemberRow', row.props).some(node => node.props.children === 'Registered'));
  const edit = renderer();
  const props = { household, onClose() {}, initialEditingMemberId: 'legacy-account' };
  let editor = edit('EditHouseholdModal', props);
  assert.equal(editor.filter(node => node.props.children === 'Registered').length, 2);
  editor.find(node => node.props.accessibilityLabel === 'Member options for Legacy Registered').props.onPress();
  editor = edit('EditHouseholdModal', props);
  assert.ok(editor.some(node => node.props.children === 'Registered members cannot be edited or removed here.'));
  assert.ok(editor.filter(node => node.props.children === 'Edit Member' || node.props.children === 'Remove Member')
    .every(label => editor.some(node => node.props.disabled === true && nodes(node).includes(label))));
});

test('verification button stays disabled until Firebase confirms verification', async () => {
  const values: any[] = [];
  const refs: any[] = [];
  let cursor = 0, refCursor = 0, confirmed = false;
  const effects: (() => void)[] = [];
  const intervals: (() => void)[] = [];
  const routes: string[] = [];
  const screen = load('app/verify-email.tsx', {
    react: {
      useState: (initial: any) => { const index = cursor++; if (!(index in values)) values[index] = initial;
        return [values[index], (value: any) => { values[index] = typeof value === 'function' ? value(values[index]) : value; }]; },
      useRef: (initial: any) => refs[refCursor++] ?? (refs[refCursor - 1] = { current: initial }),
      useEffect: (callback: () => void) => effects.push(callback),
    },
    'react-native': { AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) }, StyleSheet: { create: (s: any) => s }, View: 'View' },
    'expo-router': { useRouter: () => ({ replace: (route: string) => routes.push(route) }), useLocalSearchParams: () => ({}) },
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'resident', email: 'resident@example.org' }, refreshVerification: async () => confirmed }) },
    '@/components/buttons/PrimaryButton': { PrimaryButton: 'PrimaryButton' },
  }, { setInterval: (callback: () => void) => { intervals.push(callback); return 1; }, clearInterval() {}, setTimeout: () => 1, clearTimeout() {} });
  const render = () => { cursor = 0; refCursor = 0; return nodes(screen.default()).find(node => node.type === 'PrimaryButton'); };
  assert.equal(render().props.disabled, true);
  effects[0](); await flush();
  assert.equal(render().props.disabled, true);
  confirmed = true; intervals[0](); await flush();
  const enabled = render();
  assert.equal(enabled.props.disabled, false);
  assert.equal(routes.length, 0);
  enabled.props.onPress(); await flush();
  assert.equal(routes[0], '/(tabs)/home');
});

test('official activation switches a regular or manual-emergency resident and announces each server activation once', async () => {
  for (const manual of [false, true, null]) {
    let state = reduceEmergencyViewState(INITIAL_EMERGENCY_VIEW_STATE, {
      type: 'sync', uid: 'resident', mode: emergencyState.normalizeEmergencyMode({ active: false, revision: 1 }), ready: true,
    });
    state = manual === null ? INITIAL_EMERGENCY_VIEW_STATE : reduceEmergencyViewState(state, { type: 'select', uid: 'resident', active: manual });
    const notices: unknown[] = [];
    const cache = new Map<string, string>();
    let snapshot: (value: any) => void = () => {};
    let cleanup: any;
    let startupRead: (snapshot: any) => void = () => {};
    const startup = new Promise(resolve => { startupRead = resolve; });
    const provider = load('src/contexts/EmergencyModeContext.tsx', {
      react: { createContext: () => ({ Provider: 'Provider' }), useRef: (value: any) => ({ current: value }),
        useReducer: () => [state, (action: any) => { state = reduceEmergencyViewState(state, action); }],
        useEffect: (callback: () => any) => { cleanup = callback(); } },
      'react-native': { Alert: { alert: (...args: any[]) => notices.push(args) }, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } },
      'expo-network': { addNetworkStateListener: () => ({ remove() {} }), getNetworkStateAsync: async () => ({ isConnected: true }) },
      '@react-native-async-storage/async-storage': { __esModule: true, default: { getItem: async (key: string) => cache.get(key) ?? null, setItem: async (key: string, value: string) => { cache.set(key, value); } } },
      'firebase/firestore': { doc: () => ({}), getDocFromServer: () => startup, onSnapshot: (_ref: any, _options: any, next: any) => { snapshot = next; return () => {}; } },
      '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'resident', role: 'RESIDENT' }, initializing: false }) },
      '@/contexts/LanguageContext': { useLanguage: () => ({ t: (text: string) => text }) },
      '@/services/emergencyModeState': emergencyState,
    }, { setTimeout: () => 1, clearTimeout() {} });
    provider.EmergencyModeProvider({ children: null });
    const sync = (active: boolean, revision: number, fromCache = false) => snapshot({
      exists: () => true, metadata: { fromCache, hasPendingWrites: false }, data: () => ({ active, revision }),
    });
    sync(manual !== null, manual === null ? 1 : 2, true); await flush(); assert.equal(notices.length, 0);
    if (manual === null) assert.equal(state.ready, false);
    startupRead({ data: () => ({ active: true, revision: 2 }) }); await flush();
    assert.equal(state.ready, true);
    assert.equal(emergencyViewActive(state), true);
    assert.equal(notices.length, 1);
    sync(true, 2); await flush(); assert.equal(notices.length, 1);
    sync(false, 3); sync(true, 4); await flush(); assert.equal(notices.length, 2);
    cleanup();
  }
});

const householdPreview = { id: 'H-ABCDE', name: 'Dela Cruz', head: 'Juan', members: [
  { id: 'head', name: 'Juan', relationship: 'Head', linked: true },
  { id: 'original-maria', name: 'Maria Dela Cruz', relationship: 'Wife', linked: false },
] };
function joinHarness() {
  const requests: any[] = [];
  const render = renderHooks('src/screens/HouseholdScreen.tsx', {
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'maria', name: 'Registered Maria' } }) },
    '@/hooks/useAndroidBack': { useAndroidBack() {} },
    '@/services/households': {
      previewHouseholdMembership: async (code: string) => { assert.ok(['HH-00001', 'H-ABCDE'].includes(code)); return householdPreview; },
      requestHouseholdMembership: async (id: string, selection: any) => requests.push({ id, ...selection }),
    },
    '@/components/buttons/PrimaryButton': { PrimaryButton: 'Primary' },
    '@/components/buttons/SecondaryButton': { SecondaryButton: 'Secondary' },
  }, '\nexport { JoinHousehold, EditHouseholdModal };');
  const tree = () => render('JoinHousehold', { onBack() {} });
  const press = async (title: string) => { const node = tree().find(node => node.props.title === title); assert.ok(node); assert.ok(!node.props.disabled); node.props.onPress(); await flush(); };
  return { render, tree, press, requests };
}

test('joining selects a manual member and confirms the existing ID before requesting approval', async () => {
  const { tree, press, requests } = joinHarness();
  tree().find(node => node.props.label === 'Household ID or Reference').props.setValue('HH-00001');
  await press('Find Household');
  const choices = tree().filter(node => node.props.accessibilityRole === 'radio');
  assert.equal(choices[0].props.disabled, true);
  assert.equal(choices[1].props.disabled, false);
  assert.ok(tree().some(node => node.props.children === 'Already Registered'));
  assert.equal(tree().find(node => node.props.title === 'Continue').props.disabled, true);
  choices[1].props.onPress(); await press('Continue');
  assert.ok(tree().some(node => node.props.children === 'Maria Dela Cruz'));
  assert.ok(tree().some(node => node.props.children === 'Wife'));
  assert.equal(requests.length, 0);
  await press('Request to Join');
  assert.deepEqual(requests, [{ id: 'H-ABCDE', memberId: 'original-maria' }]);
  assert.ok(tree().some(node => node.props.children === 'Pending Approval'));
});

test('not-listed residents must enter a relationship and request approval without adding a member locally', async () => {
  const { tree, press, requests } = joinHarness();
  tree().find(node => node.props.label === 'Household ID or Reference').props.setValue('HH-00001');
  await press('Find Household'); await press("I'm Not Listed");
  assert.equal(Boolean(tree().find(node => node.props.title === 'Continue').props.disabled), true);
  tree().find(node => node.props.label === 'Relationship to Head').props.setValue('Daughter');
  await press('Continue');
  assert.ok(tree().some(node => node.props.children === 'Registered Maria'));
  assert.equal(requests.length, 0);
  await press('Request to Join');
  assert.deepEqual(requests, [{ id: 'H-ABCDE', relationship: 'Daughter' }]);
  assert.equal(householdPreview.members.length, 2);
});

test('member menus keep registered identities protected and confirm manual member removal before saving', async () => {
  const prompts: any[] = [], saves: any[] = [];
  const render = renderHooks('src/screens/HouseholdScreen.tsx', {
    'react-native': { Alert: { alert: (...args: any[]) => prompts.push(args) } },
    '@/services/households': { saveHouseholdWithMembers: async (...args: any[]) => saves.push(args) },
    'expo-crypto': { randomUUID: () => 'new-person' },
    '@/components/buttons/PrimaryButton': { PrimaryButton: 'Primary' },
    '@/components/buttons/SecondaryButton': { SecondaryButton: 'Secondary' },
  }, '\nexport { EditHouseholdModal };');
  const props = { household: { ...householdPreview, createdBy: 'head', street: 'Street', contact: '9171234567',
    members: [{ id: 'head', name: 'Juan', userId: 'head', relationship: 'Head' }, { id: 'registered', name: 'Ana', userId: 'ana', relationship: 'Daughter' }, { id: 'original-maria', name: 'Maria', relationship: 'Wife' }] }, onClose() {} };
  const tree = () => render('EditHouseholdModal', props);
  const menu = (name: string) => tree().find(node => node.props.accessibilityLabel === 'Member options for ' + name).props.onPress();
  const action = (label: string) => tree().find(node => node.props.accessibilityRole === 'button' && node.props.children?.props?.children === label);
  assert.equal(tree().filter(node => node.props.accessibilityLabel?.startsWith('Member options for ')).length, 3);
  assert.equal(tree().some(node => node.props.label === 'Member name'), false);
  for (const name of ['Juan', 'Ana']) {
    menu(name);
    assert.equal(action('Edit Member').props.disabled, true);
    assert.equal(action('Remove Member').props.disabled, true);
    action('Remove Member').props.onPress(); assert.equal(prompts.length, 0);
  }
  menu('Maria'); action('Edit Member').props.onPress();
  tree().find(node => node.props.label === 'Member name').props.setValue('Maria Updated');
  tree().find(node => node.props.title === 'Done').props.onPress();
  menu('Maria Updated'); action('Remove Member').props.onPress();
  assert.equal(prompts[0][2][0].style, 'cancel'); assert.match(prompts[0][1], /previous evacuation attendance will be kept/);
  assert.ok(tree().some(node => node.props.children === 'Maria Updated'));
  assert.equal(saves.length, 0);
  prompts[0][2][1].onPress();
  assert.equal(tree().some(node => node.props.children === 'Maria Updated'), false);
  tree().find(node => node.props.title === 'Add Household Member').props.onPress();
  tree().find(node => node.props.label === 'Member name').props.setValue('Pedro');
  tree().find(node => node.props.label === 'Relationship to Head').props.setValue('Son');
  tree().find(node => node.props.title === 'Add Member').props.onPress();
  assert.ok(tree().some(node => node.props.children === 'Pedro'));
  await tree().find(node => node.props.title === 'Save Changes').props.onPress(); await flush();
  assert.equal(saves.length, 1);
  assert.deepEqual(Array.from(saves[0][1].members, (member: any) => member.id), ['head', 'registered', 'new-person']);
  assert.equal(props.household.members.length, 3);
});

test('membership decisions notify only their resident after approval or rejection', () => {
  const { membershipDecisionNotification: notify } = load('src/contexts/NotificationsContext.tsx', {
    react: { createContext: () => ({}) },
    '@/services/firestoreMappers': { timestampText: () => 'Now' },
  }, {}, '\nexport { membershipDecisionNotification };');
  const data = { userId: 'maria', householdId: 'H-ABCDE', status: 'Pending' };
  assert.equal(notify('request', data, [], 'maria'), null);
  assert.equal(notify('request', { ...data, status: 'Approved' }, [], 'other'), null);
  const approval = notify('request', { ...data, status: 'Approved' }, [], 'maria');
  assert.equal(approval.kind, 'household'); assert.equal(approval.read, false);
  assert.match(approval.message, /request to join the household has been approved/);
  assert.equal(notify('request', { ...data, status: 'Approved' }, ['household-request:request'], 'maria').read, true);
  assert.equal(notify('request', { ...data, status: 'Rejected', decisionReason: 'Already linked' }, [], 'maria').message, 'Already linked');
});

test('joining through the household scanner opens the same member selection without submitting', async () => {
  const { tree, press, requests } = joinHarness();
  await press('Scan Household QR');
  const scanner = tree().find(node => node.type?.name === 'HouseholdScanner');
  assert.ok(scanner); scanner.props.onScan('H-ABCDE'); await flush();
  assert.equal(tree().filter(node => node.props.accessibilityRole === 'radio').length, 2);
  assert.equal(requests.length, 0);
});

test('head must confirm identity in the approval prompt showing account, selected member and relationship', async () => {
  const decisions: any[] = [], prompts: any[] = [];
  const request = { id: 'request', userId: 'maria', householdId: 'H-ABCDE', name: 'Registered Maria', memberId: 'original-maria', selectedMemberName: 'Maria Dela Cruz', relationship: 'Wife', status: 'Pending' };
  const render = renderHooks('src/screens/HouseholdScreen.tsx', {
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'head' } }) },
    '@/services/households': { watchHouseholdRequests: (_: any, callback: any) => { callback([request]); return () => {}; },
      decideHouseholdRequest: async (...args: any[]) => decisions.push(args) },
    '@/components/buttons/PrimaryButton': { PrimaryButton: 'Primary' },
    '@/components/buttons/SecondaryButton': { SecondaryButton: 'Secondary' },
    'react-native': { Alert: { alert: (...args: any[]) => prompts.push(args) } },
  }, '\nexport { MembershipRequests };', true);
  const tree = () => render('MembershipRequests', { householdId: 'H-ABCDE' });
  tree(); tree().find(node => node.props.title === 'Approve').props.onPress();
  assert.equal(decisions.length, 0);
  const [title, message, actions] = prompts[0];
  assert.equal(title, 'Confirm Resident Identity');
  for (const name of ['Registered Maria', 'Maria Dela Cruz', 'Wife']) assert.ok(message.includes(name));
  assert.match(message, /matching name alone is not proof/);
  assert.equal(actions[0].style, 'cancel');
  actions[1].onPress(); await flush();
  assert.equal(decisions.length, 1); assert.equal(decisions[0][1], true); assert.equal(decisions[0][2], true);
  tree().find(node => node.props.title === 'Reject').props.onPress(); await flush();
  assert.equal(decisions[1][1], false);
});

test('head request shortcut hides empty requests and opens pending review without changing decisions', () => {
  let pending: any[] = [];
  const render = renderHooks('src/screens/HouseholdScreen.tsx', {
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'head' } }) },
    '@/services/households': { watchHouseholdRequests: (_: any, callback: any) => { callback(pending); return () => {}; } },
    '@/components/buttons/PrimaryButton': { PrimaryButton: 'Primary' },
    '@/components/buttons/SecondaryButton': { SecondaryButton: 'Secondary' },
  }, '\nexport { MembershipRequests };', true);
  const tree = () => render('MembershipRequests', { householdId: 'H-ABCDE', compact: true });
  tree(); assert.equal(tree().length, 0);
  pending = [{ id: 'pending', name: 'Applicant', relationship: 'Sibling', status: 'Pending' }, { id: 'old', status: 'Approved' }];
  tree(); let result = tree();
  assert.ok(result.some(node => node.props.children === 'Membership Requests (1)'));
  assert.equal(result.some(node => node.props.title === 'Approve'), false);
  result.find(node => node.props.accessibilityRole === 'button').props.onPress();
  result = tree(); assert.ok(result.some(node => node.props.title === 'Approve')); assert.ok(result.some(node => node.props.title === 'Reject'));
  pending = []; tree(); assert.equal(tree().length, 0);
});

test('head dashboard member actions reuse guarded editing and removal while members remain read-only', async () => {
  const prompts: any[] = [], saves: any[] = [];
  let uid = 'head';
  const household = { id: 'H-ABCDE', name: 'Household', createdBy: 'head', street: 'Street', contact: '9171234567', barangay: 'Wawa', members: [
    { id: 'head', userId: 'head', name: 'Head', relationship: 'Head' }, { id: 'manual', name: 'Maria', relationship: 'Wife' },
  ] };
  const render = renderHooks('src/screens/HouseholdScreen.tsx', {
    'react-native': { useWindowDimensions: () => ({ width: 320 }), Alert: { alert: (...args: any[]) => prompts.push(args) } },
    '@/contexts/AuthContext': { useAuth: () => ({ user: { id: uid } }) },
    '@/contexts/LanguageContext': { useLanguage: () => ({ t: (value: string) => value }) },
    '@/services/households': { saveHouseholdWithMembers: async (...args: any[]) => saves.push(args) },
  }, '\nexport { HouseholdDashboard };');
  const tree = () => render('HouseholdDashboard', { household });
  const manual = () => tree().find(node => node.props.member?.id === 'manual');
  const action = (label: string) => tree().find(node => node.props.accessibilityRole === 'button' && node.props.children?.props?.children === label);
  manual().props.onManage(); action('Edit Member').props.onPress();
  const modal = tree().find(node => node.props.initialEditingMemberId === 'manual'); assert.ok(modal);
  modal.props.onClose(); manual().props.onManage(); action('Remove Member').props.onPress();
  assert.equal(saves.length, 0); assert.match(prompts[0][1], /previous evacuation attendance will be kept/);
  await prompts[0][2][1].onPress(); await flush();
  assert.equal(saves.length, 1); assert.deepEqual(Array.from(saves[0][1].members, (member: any) => member.id), ['head']);
  assert.equal(household.members.length, 2);
  uid = 'member'; assert.equal(manual().props.onManage, undefined);
  assert.equal(tree().some(node => node.props.accessibilityLabel === 'Edit Household'), false);
});

test('mobile report outbox sends the incident pin to the backend and never copies the resident home barangay', async () => {
  let handler: any;
  const requests: any[] = [], saved: any[] = [];
  const auth = { currentUser: { uid: 'resident' } };
  let unavailable = true, invalidReceipt = false;
  load('src/services/reports.ts', {
    '@/services/firebase': { auth, db: {} },
    '@/services/outbox': { registerOutboxHandler: (_: any, value: any) => { handler = value; }, saveOutboxJob: async (job: any) => saved.push(job) },
    './backendOperation': { backendOperation: async (path: string, body: any) => { requests.push({ path, body }); if (unavailable) throw Error('Backend unavailable'); return invalidReceipt ? undefined : { id: body.id }; } },
    '@/services/readTimeout': { readWithTimeout: (value: any) => value },
    '@/services/validation': { normalizeUserRole: (role: string) => role, reportPriority: () => 'Normal' },
    'firebase/firestore': { doc: (_: any, name: string, id: string) => ({ name, id }), getDoc: async (ref: any) => ({ exists: () => ref.name === 'users', data: () => ({ role: 'RESIDENT', name: 'Resident', barangayId: 'barangay_borol_1st' }) }) },
  });
  const job = { id: 'outbox-job', ownerId: 'resident', createdAt: '2026-11-13T01:00:00Z', payload: { type: 'flood', input: { location: 'Wawa incident', description: 'Flooding', latitude: 14.81329798, longitude: 120.90529689, waterLevel: 'Knee Deep' } } };
  await assert.rejects(handler(job), /Backend unavailable/);
  assert.equal(requests[0].path, 'reports/submit');
  assert.equal(requests[0].body.barangayId, undefined); assert.equal(requests[0].body.latitude, job.payload.input.latitude); assert.equal(requests[0].body.ownerId, 'resident');
  unavailable = false; await handler(job); assert.equal(saved.length, 1);
  invalidReceipt = true; await assert.rejects(handler(job), /could not be confirmed/);
  const missingPin = { ...job, payload: { ...job.payload, input: { ...job.payload.input, latitude: undefined } } };
  await assert.rejects(handler(missingPin), /Select the report location/);
  assert.equal(requests.length, 3);
});


test('screen containers apply insets once and leave BO tab-bar space to its navigator', () => {
  const native: any = { ScrollView: 'Scroll', View: 'View', StyleSheet: { create: (value: any) => value } };
  Object.defineProperty(native, 'SafeAreaView', { get() { throw new Error('Deprecated native SafeAreaView accessed'); } });
  const { ScreenContainer } = load('src/components/layout/ScreenContainer.tsx', {
    'react-native': native,
    'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 24, bottom: 48, left: 0, right: 0 }) },
  });
  const standalone = ScreenContainer({ children: 'Body' });
  assert.equal(standalone.type, 'View');
  assert.equal(standalone.props.style[1].paddingTop, 24);
  assert.equal(standalone.props.style[1].paddingBottom, 48);
  const tabScreen = ScreenContainer({ header: 'Header', children: 'Body', scrollable: true, bottomSafeArea: false });
  assert.equal(tabScreen.props.style[1].paddingTop, 0);
  assert.equal(tabScreen.props.style[1].paddingBottom, 0);
  const scroll = nodes(tabScreen).find(node => node.type === 'Scroll');
  assert.equal(scroll.props.contentInsetAdjustmentBehavior, 'never');
  assert.equal(scroll.props.automaticallyAdjustContentInsets, false);
});
