import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLanguage } from '@/contexts/LanguageContext';
import { colors, fontFamily } from '@/theme';

export default function OfficialLayout() {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();

  return <Tabs backBehavior="history" screenOptions={{ headerShown: false, tabBarHideOnKeyboard: true, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.text.secondary, tabBarStyle: [styles.bar, { height: 64 + insets.bottom, paddingBottom: insets.bottom }], tabBarLabelStyle: styles.label }}>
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

const styles = StyleSheet.create({ bar: { backgroundColor: colors.background.default, borderTopColor: colors.border.default, borderTopWidth: 1, paddingTop: 5 }, label: { fontFamily: fontFamily.medium, fontSize: 11, lineHeight: 14 } });
