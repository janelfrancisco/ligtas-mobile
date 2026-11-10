import { Image } from 'expo-image';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LocalizedText as DrawerText } from '@/components/common/LocalizedText';
import { NotificationBadge } from '@/components/notifications/NotificationBadge';
import { ProfileAvatar } from '@/components/common/ProfileAvatar';
import { useAuth } from '@/contexts/AuthContext';
import { useEmergencyMode } from '@/contexts/EmergencyModeContext';
import { useNotifications } from '@/contexts/NotificationsContext';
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
  const { active: emergencyActive, loading: emergencyModeLoading, freshness: emergencyFreshness } = useEmergencyMode();
  const emergencyModeConfirmed = emergencyActive !== null;
  const pathname = usePathname();
  const [drawerVisible, setDrawerVisible] = useState(false);
  useEffect(() => {
    if (!showModeToggle || emergencyModeLoading || emergencyActive === null) return;
    if (emergencyActive && !pathname.startsWith('/emergency/')) router.replace('/emergency/evacuation' as Href);
    else if (!emergencyActive && pathname.startsWith('/emergency/')) router.replace('/(tabs)/home');
  }, [emergencyActive, emergencyModeLoading, pathname, showModeToggle]);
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

      <View style={{ flex: 1, minWidth: 0 }}>{title === 'LigTAS' ? <BrandLogo width={44} onDark /> : <Text numberOfLines={1} style={[styles.brand, showModeToggle && styles.brandCompact]}>{title}</Text>}</View>

      {showModeToggle ? (
        <View style={styles.modeToggle}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: emergencyModeConfirmed && !emergencyActive }} accessibilityHint={emergencyModeLoading || emergencyFreshness !== 'verified' ? 'Emergency mode status is not currently verified' : undefined} style={[styles.modeButton, emergencyModeConfirmed && !emergencyActive && styles.modeButtonActive]} onPress={() => {
            if (emergencyActive === true) Alert.alert('Emergency Mode is active', 'The municipality-wide Emergency Mode is active. Emergency information remains the primary view.');
            else router.replace('/(tabs)/home');
          }}>
            <Text style={[styles.modeText, emergencyModeConfirmed && !emergencyActive && styles.modeTextActive]}>Regular</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: emergencyActive === true }} accessibilityHint={emergencyModeLoading || emergencyFreshness !== 'verified' ? 'Emergency mode status is not currently verified' : undefined} style={[styles.modeButton, emergencyActive === true && { backgroundColor: '#FEE2E2' }]} onPress={() => {
            if (emergencyModeLoading || emergencyActive === null) Alert.alert('Emergency Mode status unavailable', 'Connect to verify the official system-wide mode before switching views.');
            else if (!emergencyActive) Alert.alert('Emergency Mode is not active', 'Only authorized municipality administrators can activate system-wide Emergency Mode.');
            else router.replace('/emergency/evacuation' as Href);
          }}>
            <Text style={[styles.modeText, emergencyActive === true && { color: '#B91C1C' }]}>Emergency</Text>
          </Pressable>
        </View>
      ) : null}
      {showNotifications ? <Pressable accessibilityRole="button" accessibilityLabel={`Notifications, ${unreadCount} unread`} style={styles.notifyButton} onPress={onNotificationPress ?? (() => router.push('/notifications' as Href))}><Ionicons name="notifications-outline" size={22} color={colors.text.inverse} /><NotificationBadge visible={unreadCount > 0} /></Pressable> : null}
      </View>
      {showModeToggle && emergencyFreshness !== 'verified' ? <Text accessibilityLiveRegion="polite" style={styles.modeSyncText}>{emergencyModeLoading ? 'Checking official Emergency Mode status…' : emergencyFreshness === 'cached' ? 'Showing saved Emergency Mode status. Reconnect to verify the current mode.' : 'Official Emergency Mode status is not verified.'}</Text> : null}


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
  const { user } = useAuth();
  const { active: emergencyActive } = useEmergencyMode();
  const pathname = usePathname();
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
  return <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
    <View style={styles.drawerOverlay}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close menu" style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={styles.drawer} accessibilityViewIsModal>
        <View style={[styles.drawerBrand, { paddingTop: insets.top + 6, backgroundColor: emergencyActive === true ? colors.danger : colors.primary }]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none"><Image source={require('../../../assets/images/balagtas-municipal-hall.jpg')} style={{ width: '100%', height: '100%', opacity: 0.22 }} contentFit="cover" contentPosition={{ top: '30%', left: '50%' }} accessible={false} /></View>
          <BrandLogo width={54} onDark />
          <View style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={onClose} style={styles.drawerClose}><Ionicons name="close" size={24} color={colors.text.inverse} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.drawerContent, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.drawerAccount}>
            <View style={styles.drawerAvatar}><ProfileAvatar photoURL={user?.photoURL} size={46} iconSize={23} /></View>
            <View style={styles.drawerAccountCopy}><Text style={styles.drawerAccountName}>{user?.name || 'LigTAS'}</Text><DrawerText style={styles.drawerAccountLabel}>Profile</DrawerText></View>
          </View>
          <DrawerText style={styles.drawerSection}>Menu</DrawerText>
          {items.slice(0, -1).map((item) => {
            const selected = pathname.split('/').pop() === item.label.toLowerCase();
            return <Pressable key={item.label} accessibilityRole="button" accessibilityState={{ selected }} style={({ pressed }) => [styles.drawerItem, selected && styles.drawerItemActive, pressed && styles.drawerItemPressed]} onPress={item.onPress}>
              <View style={[styles.drawerItemIcon, selected && styles.drawerItemIconActive]}><Ionicons name={item.icon} size={21} color={selected ? colors.primary : colors.text.secondary} /></View>
              <DrawerText style={[styles.drawerItemText, selected && styles.drawerItemTextActive]}>{item.label}</DrawerText>
              <Ionicons name="chevron-forward" size={17} color={selected ? colors.primary : colors.neutral[400]} />
            </Pressable>;
          })}
          <View style={styles.drawerFooter}>
            <Pressable accessibilityRole="button" style={({ pressed }) => [styles.drawerLogout, pressed && styles.drawerItemPressed]} onPress={items[items.length - 1].onPress}><Ionicons name="log-out-outline" size={21} color={colors.danger} /><DrawerText style={styles.drawerLogoutText}>Logout</DrawerText></Pressable>
          </View>
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  modeSyncText: { ...typography.styles.caption, fontSize: 11, lineHeight: 14, color: 'rgba(255,255,255,0.9)', paddingLeft: 46, paddingRight: 8, paddingTop: 2 },
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: 8,
    paddingBottom: 12,
    minHeight: 58,
    gap: 8,
  },
  menuButton: {
    width: 36,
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
    minWidth: 0,
  },
  brandCompact: {
    fontSize: 20,
    lineHeight: 26,
  },
  modeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.full,
    backgroundColor: '#E2E8F0',
    padding: 3,
    flexGrow: 0,
    flexShrink: 0,
  },
  modeButton: {
    minWidth: 84,
    minHeight: 26,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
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
    marginLeft: 16,
    flexShrink: 0,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: {
    width: 36,
    height: 44,
  },

  drawerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.38)',
    flexDirection: 'row',
  },
  drawer: {
    width: '84%',
    maxWidth: 340,
    height: '100%',
    backgroundColor: colors.background.muted,
  },
  drawerBrand: {
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingBottom: 8,
    backgroundColor: colors.primary,
  },
  drawerBrandText: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 22,
    lineHeight: 29,
    color: colors.text.inverse,
    flex: 1,
  },
  drawerItem: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
    borderRadius: radius.md,
    backgroundColor: colors.background.default,
  },
  drawerItemText: {
    ...typography.styles.body,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text.primary,
    flex: 1,
  },
  drawerContent: { flexGrow: 1, padding: 16 },
  drawerLogo: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  drawerClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  drawerAccount: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginBottom: 24, borderRadius: radius.md, backgroundColor: '#EAF3FF' },
  drawerAvatar: { width: 46, height: 46, borderRadius: radius.full, backgroundColor: colors.background.default, alignItems: 'center', justifyContent: 'center' },
  drawerAccountCopy: { flex: 1, gap: 3 },
  drawerAccountName: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, color: colors.text.primary },
  drawerAccountLabel: { ...typography.styles.caption, color: colors.text.secondary },
  drawerSection: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.text.secondary, marginBottom: 10, marginLeft: 4 },
  drawerItemIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.surface.card, alignItems: 'center', justifyContent: 'center' },
  drawerItemIconActive: { backgroundColor: '#DBEAFE' },
  drawerItemActive: { backgroundColor: '#EAF3FF' },
  drawerItemTextActive: { color: colors.primary, fontFamily: fontFamily.semibold },
  drawerItemPressed: { opacity: 0.7 },
  drawerFooter: { flexGrow: 1, justifyContent: 'flex-end', paddingTop: 28 },
  drawerLogout: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: radius.md, backgroundColor: '#FDEEEE', padding: 12 },
  drawerLogoutText: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 15, color: colors.danger },
});
