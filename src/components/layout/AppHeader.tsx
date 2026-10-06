import { Ionicons } from '@expo/vector-icons';
import { router, type Href } from 'expo-router';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NotificationBadge } from '@/components/notifications/NotificationBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/contexts/NotificationsContext';
import { useEmergencyMode } from '@/contexts/EmergencyModeContext';
import { colors, fontFamily, radius, typography } from '@/theme';

type AppHeaderProps = {
  showMenu?: boolean;
  showNotifications?: boolean;
  showModeToggle?: boolean;
  title?: string;
  onMenuPress?: () => void;
  onNotificationPress?: () => void;
};

export function AppHeader({
  showMenu = true,
  showNotifications = true,
  showModeToggle = true,
  title = 'LigTAS',
  onMenuPress = () => {},
  onNotificationPress,
}: AppHeaderProps) {
  const insets = useSafeAreaInsets();
  const { unreadCount } = useNotifications();
  const { signOut } = useAuth();
  const { active: emergencyActive, enterEmergencyMode, exitEmergencyMode } = useEmergencyMode();
  const [drawerVisible, setDrawerVisible] = useState(false);
  const navigateTo = (route: '/profile' | '/household' | '/settings' | '/about') => {
    setDrawerVisible(false);
    router.push(route);
  };

  return (
    <View style={[styles.header, emergencyActive && { backgroundColor: '#DC2626' }, { paddingTop: insets.top }]}>
      <View style={styles.topRow}>
      {showMenu ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Open menu" style={styles.menuButton} onPress={() => { onMenuPress(); setDrawerVisible(true); }}>
          <Ionicons name="menu" size={26} color={colors.text.inverse} />
        </Pressable>
      ) : (
        <View style={styles.placeholder} />
      )}

      <Text style={styles.brand}>{title}</Text>

      {showNotifications ? <Pressable accessibilityRole="button" accessibilityLabel={`Notifications, ${unreadCount} unread`} style={styles.notifyButton} onPress={onNotificationPress ?? (() => router.push('/notifications' as Href))}><Ionicons name="notifications-outline" size={22} color={colors.text.inverse} /><NotificationBadge visible={unreadCount > 0} /></Pressable> : null}
      </View>
      {showModeToggle ? (
        <View style={styles.modeToggle}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: !emergencyActive }} style={[styles.modeButton, !emergencyActive && styles.modeButtonActive]} onPress={() => { exitEmergencyMode(); router.replace('/(tabs)/home'); }}>
            <Text style={[styles.modeText, !emergencyActive && styles.modeTextActive]}>Regular</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: emergencyActive }} style={[styles.modeButton, emergencyActive && { backgroundColor: '#FEE2E2' }]} onPress={() => { enterEmergencyMode(); router.replace('/emergency/evacuation' as Href); }}>
            <Text style={[styles.modeText, emergencyActive && { color: '#B91C1C' }]}>Emergency</Text>
          </Pressable>
        </View>
      ) : null}


      <NavigationDrawer visible={drawerVisible} onClose={() => setDrawerVisible(false)} onNavigate={navigateTo} onLogout={signOut} />
    </View>
  );
}

function NavigationDrawer({
  visible,
  onClose,
  onNavigate,
  onLogout,
}: {
  visible: boolean;
  onClose: () => void;
  onNavigate: (route: '/profile' | '/household' | '/settings' | '/about') => void;
  onLogout: () => Promise<void>;
}) {
  const insets = useSafeAreaInsets();
  const items = [
    { label: 'Profile', icon: 'person-outline' as const, onPress: () => onNavigate('/profile') },
    { label: 'Household', icon: 'home-outline' as const, onPress: () => onNavigate('/household') },
    { label: 'Settings', icon: 'settings-outline' as const, onPress: () => onNavigate('/settings') },
    { label: 'About', icon: 'information-circle-outline' as const, onPress: () => onNavigate('/about') },
    {
      label: 'Logout',
      icon: 'log-out-outline' as const,
      onPress: () => {
        onClose();
        Alert.alert('Log Out?', 'Are you sure you want to log out?', [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Log Out',
            style: 'destructive',
            onPress: async () => {
              try { await onLogout(); router.replace('/'); } catch (error) { Alert.alert('Logout failed', error instanceof Error ? error.message : 'Please try again.'); }
            },
          },
        ]);
      },
    },
  ];
  return <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}><View style={styles.drawerOverlay}><Pressable accessibilityRole="button" accessibilityLabel="Close menu" style={StyleSheet.absoluteFill} onPress={onClose} /><ScrollView style={styles.drawer} contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}><View style={styles.drawerBrand}><Ionicons name="shield-checkmark" size={26} color={colors.primary} /><Text style={styles.drawerBrandText}>LigTAS</Text></View>{items.map((item) => <Pressable key={item.label} accessibilityRole="button" style={styles.drawerItem} onPress={item.onPress}><Ionicons name={item.icon} size={21} color={colors.text.secondary} /><Text style={styles.drawerItemText}>{item.label}</Text></Pressable>)}</ScrollView></View></Modal>;
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingBottom: 12,
    minHeight: 58,
    gap: 8,
  },
  menuButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 28,
    lineHeight: 30,
    color: colors.text.inverse,
    flex: 1,
  },
  modeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.full,
    backgroundColor: '#E2E8F0',
    padding: 4,
    alignSelf: 'stretch',
  },
  modeButton: {
    flex: 1, minHeight: 44, justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  modeButtonActive: {
    backgroundColor: colors.background.default,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  modeText: {
    ...typography.styles.caption,
    fontFamily: fontFamily.semibold,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  modeTextActive: {
    color: colors.primary,
  },
  notifyButton: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: {
    width: 44,
    height: 44,
  },

  drawerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.38)',
    flexDirection: 'row',
  },
  drawer: {
    width: '78%',
    maxWidth: 310,
    height: '100%',
    backgroundColor: colors.background.elevated,

    paddingHorizontal: 20,
  },
  drawerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 22,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.default,
    marginBottom: 10,
  },
  drawerBrandText: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 22,
    lineHeight: 29,
    color: colors.text.primary,
  },
  drawerItem: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  drawerItemText: {
    ...typography.styles.body,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text.primary,
  },
});
