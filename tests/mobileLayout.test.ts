import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import * as theme from '../src/theme';
import { roadStatusColors, evacuationCenterColor } from '../src/components/map/mapStatusColors';

const jsx = (type: any, props: any, key: string) => ({ type, props, key });
const native = { View: 'View', ScrollView: 'ScrollView', Pressable: 'Pressable', Modal: 'Modal', Platform: { OS: 'android' },
  StyleSheet: { create: (value: any) => value, absoluteFill: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }, hairlineWidth: .5 } };
function load(file: string, imports: Record<string, any>, expose = '') {
  const output: any = {};
  const code = ts.transpileModule(readFileSync(new URL('../' + file, import.meta.url), 'utf8') + expose, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, { exports: output, require: (name: string) => {
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
    if (name === '@/theme') return theme;
    if (name === 'react-native') return imports[name] ?? native;
    return imports[name] ?? {};
  } });
  return output;
}
const nodes = (tree: any): any[] => Array.isArray(tree) ? tree.flatMap(nodes) : tree?.props ? [tree, ...nodes(tree.props.children)] : [];

function legend() {
  const state: any[] = []; let cursor = 0;
  const module = load('src/components/map/MapLegend.tsx', {
    react: { useState(initial: any) { const i = cursor++; if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial;
      return [state[i], (value: any) => { state[i] = value; }]; } },
    'react-native': { ...native, Animated: { View: 'AnimatedView', Value: class { constructor(public value: number) {} }, timing: () => ({ start() {} }) } },
    '@/components/common/LocalizedText': { LocalizedText: 'Text' }, '@/contexts/LanguageContext': { useLanguage: () => ({ t: (text: string) => text }) },
    './mapStatusColors': { roadStatusColors, evacuationCenterColor },
  });
  const render = () => { cursor = 0; return nodes(module.MapLegend()); };
  return { render, toggle: () => render().find(node => node.props.accessibilityRole === 'button').props.onPress() };
}
test('the shared map legend groups every existing marker meaning and retains its expand/dismiss toggle', () => {
  const h = legend();
  assert.equal(h.render().filter(node => node.props.accessibilityRole === 'header').length, 0);
  h.toggle(); const expanded = h.render();
  assert.deepEqual(expanded.filter(node => node.props.accessibilityRole === 'header').map(node => node.props.children), ['Flood Reports', 'Road Conditions', 'Evacuation Centers']);
  for (const label of ['Reported Flood', 'Passable', 'Limited', 'Not Passable', 'Available', 'Full', 'Unavailable']) assert.ok(expanded.some(node => node.props.children === label));
  const dots = expanded.filter(node => Array.isArray(node.props.style) && node.props.style[1]?.backgroundColor).map(node => node.props.style[1].backgroundColor);
  assert.deepEqual(dots, [roadStatusColors.FLOODED, roadStatusColors.PASSABLE, roadStatusColors.LIMITED, roadStatusColors['NOT PASSABLE'], evacuationCenterColor, '#dc2626', '#64748b']);
  assert.equal(expanded.filter(node => Array.isArray(node.props.style) && node.props.style[1]?.borderTopWidth).length, 2);
  expanded.find(node => node.props.accessibilityLabel === 'Close map legend').props.onPress();
  assert.equal(h.render().filter(node => node.props.accessibilityRole === 'header').length, 0);
});
test('the legend stays between control columns and scrolls within short and narrow map bounds', () => {
  const h = legend(); h.toggle(); const tree = h.render();
  const placement = tree.find(node => node.props.style?.alignItems === 'flex-end').props.style;
  const popup = tree.find(node => node.type === 'AnimatedView').props.style[0];
  assert.equal(popup.maxWidth, '100%'); assert.equal(popup.maxHeight, '100%');
  assert.equal(tree.find(node => node.type === 'ScrollView').props.style.flexShrink, 1);
  for (const width of [280,320,360,412,740]) {
    const popupWidth = Math.min(popup.width, width - placement.left - placement.right);
    assert.ok(popupWidth > 0);
    assert.ok(width - placement.right <= width - theme.spacing.md - 44, 'recenter column stays clear');
    assert.ok(width - placement.right - popupWidth >= theme.spacing.md + 44, 'left map controls stay clear');
  }
  const dismiss = tree.find(node => node.props.accessibilityLabel === 'Close map legend').props.style;
  assert.equal(dismiss.left, placement.left); assert.equal(dismiss.right, placement.right);
  assert.equal(tree[0].props.pointerEvents, 'box-none');
});
test('bottom safe-area ownership follows visible Resident, Emergency and BO tab bars without changing scroll or keyboard behavior', () => {
  for (const [group, active, expected] of [['(tabs)',false,false],['(tabs)',true,true],['official',false,false],['official',true,false],['emergency',true,false],['profile',false,true]] as const) {
    const helper = load('src/components/layout/useScreenBottomSafeArea.ts', { 'expo-router': { useSegments: () => [group] },
      '@/contexts/EmergencyModeContext': { useEmergencyMode: () => ({ viewActive: active }) } });
    assert.equal(helper.useScreenBottomSafeArea(), expected);
    for (const bottom of [0,16,24,48]) {
      const container = load('src/components/layout/ScreenContainer.tsx', { 'react-native-safe-area-context': { useSafeAreaInsets: () => ({ top: 24, bottom, left: 8, right: 8 }) } });
      const content = { paddingBottom: 32 };
      const root = container.ScreenContainer({ header: 'Header', children: 'Last visible card', scrollable: true, bottomSafeArea: expected, contentContainerStyle: content });
      assert.equal(root.props.style[1].paddingBottom, expected ? bottom : 0);
      assert.equal(root.props.style[1].paddingLeft, 8);
      const scroll = nodes(root).find(node => node.type === 'ScrollView');
      assert.equal(scroll.props.contentContainerStyle, content);
      assert.equal(scroll.props.automaticallyAdjustKeyboardInsets, true);
      assert.equal(scroll.props.keyboardShouldPersistTaps, 'handled');
      assert.ok(nodes(root).some(node => node.props.children === 'Last visible card'));
    }
  }
});
test('Profile, Household and Settings use dynamic bottom ownership while all alert screens retain their cards above the tab bar', () => {
  for (const safe of [false,true]) {
    const react = { useState: (value: any) => [value, () => {}], useEffect() {}, useMemo: (fn: any) => fn(), useRef: (value: any) => ({ current: value }) };
    const imports = {
      react, 'expo-router': { useRouter: () => ({}), router: {} },
      '@/components/layout/ScreenContainer': { ScreenContainer: 'Container' },
      '@/components/layout/useScreenBottomSafeArea': { useScreenBottomSafeArea: () => safe },
      '@/contexts/AuthContext': { useAuth: () => ({ user: { id: 'resident', role: 'RESIDENT', name: 'Resident' } }) },
      '@/contexts/LanguageContext': { useLanguage: () => ({ t: (text: string) => text }) },
      '@/contexts/NotificationsContext': { useNotifications: () => ({ preferences: {}, isRead: () => false }) },
      '@/hooks/useAndroidBack': { useAndroidBack() {} },
    };
    for (const [file, name, expose] of [['src/screens/ProfileScreen.tsx','ProfileScreen',''],['src/screens/HouseholdScreen.tsx','HouseholdScreenContent','\nexport { HouseholdScreenContent };'],['app/(tabs)/settings.tsx','default','']]) {
      const root = load(file, imports, expose)[name]();
      assert.equal(root.props.bottomSafeArea, safe, file); assert.equal(root.props.scrollable, true, file);
    }
  }
  const alert = { id: 'alert', title: 'Important flood warning', description: 'Take care', category: 'Critical' };
  const imports = { react: { useState: (value: any) => [Array.isArray(value) ? [alert] : value, () => {}], useEffect() {}, useMemo: (fn: any) => fn() },
    'expo-router': { useRouter: () => ({}), router: {} },
    '@/components/layout/ScreenContainer': { ScreenContainer: 'Container' }, '@/components/alerts/CompactAlertCard': { CompactAlertCard: 'Alert' },
    '@/components/alerts/AlertCard': { AlertCard: 'Alert' }, '@/contexts/ResidentAlertsContext': { useResidentAlerts: () => ({ alerts: [alert] }) },
    '@/contexts/OfficialAlertsContext': { useOfficialAlerts: () => ({ alerts: [alert] }) },
    '@/contexts/AuthContext': { useAuth: () => ({ user: { role: 'BARANGAY_OFFICIAL' } }) },
    '@/contexts/NotificationsContext': { useNotifications: () => ({ isRead: () => false }) }, '@/services/alertFeed': { matchesAlertDate: () => true } };
  for (const [file, name] of [['app/emergency/alerts.tsx','default'],['src/screens/AlertsScreen.tsx','AlertsScreen'],['app/official/alerts.tsx','default']]) {
    const root = load(file, imports)[name]();
    assert.equal(root.props.bottomSafeArea, false, file); assert.equal(root.props.scrollable, true, file);
    assert.ok(nodes(root).some(node => node.type === 'Alert' || node.props.alert?.id === 'alert'), file);
  }
});
