import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs, useSegments } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fontFamily } from '@/theme';
import { useEmergencyMode } from '@/contexts/EmergencyModeContext';
export default function EmergencyLayout() { const insets = useSafeAreaInsets();
  const [group] = useSegments();
  const { loading, viewActive } = useEmergencyMode();
  if (loading) return null;
  if (group === 'emergency' && !viewActive) return <Redirect href="/(tabs)/home" />;
  return <Tabs backBehavior="history" screenOptions={{ headerShown: false, tabBarActiveTintColor: '#DC2626', tabBarInactiveTintColor: colors.text.secondary, tabBarStyle: [styles.bar, { height: 60 + insets.bottom, paddingBottom: insets.bottom }], tabBarLabelStyle: styles.label }}><Tabs.Screen name="evacuation" options={{ title: 'Evacuation', tabBarIcon: ({ color, size }) => <Ionicons name="home" color={color} size={size} /> }} /><Tabs.Screen name="alerts" options={{ title: 'Alerts', tabBarIcon: ({ color, size }) => <Ionicons name="warning" color={color} size={size} /> }} /><Tabs.Screen name="hotlines" options={{ title: 'Hotlines', tabBarIcon: ({ color, size }) => <Ionicons name="call" color={color} size={size} /> }} /></Tabs>; }
const styles = StyleSheet.create({ bar: { backgroundColor: colors.background.default, borderTopColor: '#F3D1D1', borderTopWidth: 1 }, label: { fontFamily: fontFamily.medium, fontSize: 11, lineHeight: 14 } });
