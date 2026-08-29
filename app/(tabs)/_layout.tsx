import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedTabBarButton } from '@/components/navigation/AnimatedTabBarButton';
import { colors, fontFamily, spacing } from '@/theme';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.text.secondary,
        tabBarStyle: {
          ...styles.tabBar,
          height: styles.tabBar.height + Math.max(insets.bottom, 0),
          paddingBottom: Math.max(insets.bottom, 0),
        },
        tabBarLabelStyle: styles.tabBarLabel,
        tabBarItemStyle: styles.tabBarItem,
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
          tabBarButton: (props) => <AnimatedTabBarButton {...props} icon="home" label="Home" routeName="home" />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Map',
          tabBarIcon: ({ color, size }) => <Ionicons name="map" size={size} color={color} />,
          tabBarButton: (props) => <AnimatedTabBarButton {...props} icon="map" label="Map" routeName="map" />,
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: 'Alerts',
          tabBarIcon: ({ color, size }) => <Ionicons name="notifications" size={size} color={color} />,
          tabBarButton: (props) => <AnimatedTabBarButton {...props} icon="notifications" label="Alerts" routeName="alerts" />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarIcon: ({ color, size }) => <Ionicons name="document-text" size={size} color={color} />,
          tabBarButton: (props) => <AnimatedTabBarButton {...props} icon="document-text" label="Reports" routeName="reports" />,
        }}
      />
      <Tabs.Screen
        name="preparedness"
        options={{
          title: 'Prepared',
          tabBarIcon: ({ color, size }) => <Ionicons name="shield-checkmark" size={size} color={color} />,
          tabBarButton: (props) => <AnimatedTabBarButton {...props} icon="shield-checkmark" label="Prepared" routeName="preparedness" />,
        }}
      />
      <Tabs.Screen name="household" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
      <Tabs.Screen name="about" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.background.default,
    borderTopWidth: 1,
    borderTopColor: colors.border.default,
    height: 78,
    paddingTop: 0,
    paddingBottom: 0,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 8,
  },
  tabBarItem: {
    paddingVertical: spacing.xs,
  },
  tabBarLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    lineHeight: 14,
    marginTop: spacing.xs,
  },
});
