import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLanguage } from '@/contexts/LanguageContext';
import { colors, fontFamily } from '@/theme';

export default function OfficialLayout() {
  const insets = useSafeAreaInsets();
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => { shown.remove(); hidden.remove(); };
  }, []);
  const { t } = useLanguage();

  return <Tabs
    tabBar={({ state, descriptors, navigation }) => keyboardVisible ? null : (
      <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
        <View style={styles.items}>
          {state.routes.filter(route => tabIcons[route.name]).map(route => {
            const selected = state.routes[state.index].key === route.key;
            const options = descriptors[route.key].options;
            const color = selected ? colors.primary : colors.text.secondary;
            return <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={options.title ?? route.name}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!selected && !event.defaultPrevented) navigation.navigate(route.name, route.params);
              }}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            >
              <Ionicons name={tabIcons[route.name]} size={24} color={color} />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={[styles.label, { color }]}>{options.title ?? route.name}</Text>
            </Pressable>;
          })}
        </View>
      </View>
    )}
    backBehavior="history" screenOptions={{ headerShown: false, tabBarHideOnKeyboard: true, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.text.secondary, tabBarLabelStyle: styles.label }}>
    <Tabs.Screen name="dashboard" options={{ title: t('Home'), tabBarIcon: ({ color, size }) => <Ionicons name="home" color={color} size={size} /> }} />
    <Tabs.Screen name="reports" options={{ title: t('Reports'), tabBarIcon: ({ color, size }) => <Ionicons name="document-text" color={color} size={size} /> }} />
    <Tabs.Screen name="qr-scan" options={{ title: t('QR Scan'), tabBarIcon: ({ color, size }) => <Ionicons name="qr-code" color={color} size={size} /> }} />
    <Tabs.Screen name="evacuation" options={{ title: t('Evacuation'), tabBarIcon: ({ color, size }) => <Ionicons name="home" color={color} size={size} /> }} />
    <Tabs.Screen name="alerts" options={{ title: t('Alerts'), tabBarIcon: ({ color, size }) => <Ionicons name="notifications" color={color} size={size} /> }} />
    <Tabs.Screen name="create-alert" options={{ href: null }} />
    <Tabs.Screen name="alert-details" options={{ href: null }} />
    <Tabs.Screen name="submit-report" options={{ href: null }} />
    <Tabs.Screen name="profile" options={{ href: null }} />
    <Tabs.Screen name="settings" options={{ href: null }} />
    <Tabs.Screen name="about" options={{ href: null }} />
  </Tabs>;
}

const tabIcons: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  dashboard: 'home',
  reports: 'document-text',
  'qr-scan': 'qr-code',
  evacuation: 'home',
  alerts: 'notifications',
};

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.background.default, borderTopColor: colors.border.default, borderTopWidth: StyleSheet.hairlineWidth },
  items: { height: 64, flexDirection: 'row', alignItems: 'stretch' },
  item: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 2 },
  label: { fontFamily: fontFamily.medium, fontSize: 11, lineHeight: 16 },
  pressed: { opacity: 0.7 },
});
