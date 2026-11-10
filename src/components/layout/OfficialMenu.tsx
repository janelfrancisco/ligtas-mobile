import { Image } from 'expo-image';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

const entries = [
  { label: 'Profile', description: 'View account details and personal information', icon: 'person-outline', route: '/official/profile' },
  { label: 'Settings', description: 'Manage available app preferences', icon: 'settings-outline', route: '/official/settings' },
  { label: 'About LigTAS', description: 'View system information', icon: 'information-circle-outline', route: '/official/about' },
] as const;

export function OfficialMenu({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();
  const { t } = useLanguage();
  const pathname = usePathname();
  const logout = () => {
    onClose();
    Alert.alert(t('Log out?'), t('Are you sure you want to log out?'), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Log Out'), style: 'destructive', onPress: async () => {
        try { await signOut(); router.replace('/'); }
        catch { Alert.alert(t('Logout failed'), t('Please try again.')); }
      } },
    ]);
  };
  return <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Close menu')} style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={styles.drawer} accessibilityViewIsModal>
        <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none"><Image source={require('../../../assets/images/balagtas-municipal-hall.jpg')} style={{ width: '100%', height: '100%', opacity: 0.22 }} contentFit="cover" contentPosition={{ top: '30%', left: '50%' }} accessible={false} /></View>
          <BrandLogo width={54} onDark />
          <View style={styles.copy}><Text style={styles.role}>Barangay Official</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Close menu')} style={styles.close} onPress={onClose}><Ionicons name="close" size={24} color={colors.text.inverse} /></Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 20 }]}>
          <Text translate={false} style={styles.name}>{user?.name || 'LigTAS'}</Text>
          {entries.map(item => <Pressable key={item.route} accessibilityRole="button" accessibilityState={{ selected: pathname === item.route }} onPress={() => { onClose(); router.push(item.route); }} style={({ pressed }) => [styles.row, pathname === item.route && styles.selected, pressed && styles.pressed]}>
            <View style={styles.icon}><Ionicons name={item.icon} size={22} color={colors.primary} /></View>
            <View style={styles.copy}><Text style={styles.label}>{item.label}</Text></View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.disabled} />
          </Pressable>)}
          <View style={styles.footer}><Pressable accessibilityRole="button" onPress={logout} style={({ pressed }) => [styles.row, styles.logout, pressed && styles.pressed]}>
            <Ionicons name="log-out-outline" size={23} color={colors.danger} />
            <View style={styles.copy}><Text style={[styles.label, { color: colors.danger }]}>Logout</Text><Text style={styles.description}>Sign out of the account</Text></View>
          </Pressable></View>
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(15,23,42,0.38)' },
  drawer: { width: '86%', maxWidth: 360, backgroundColor: colors.background.muted },
  header: { overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 8, backgroundColor: colors.primary },
  copy: { flex: 1, minWidth: 0 },
  brand: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 22, color: colors.text.inverse },
  role: { ...typography.styles.caption, color: '#DBEAFE' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: 16 },
  name: { ...typography.styles.body, fontFamily: fontFamily.semibold, color: colors.text.primary, marginBottom: 20, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, minHeight: 72, marginBottom: 10, borderRadius: radius.md, backgroundColor: colors.background.default },
  selected: { backgroundColor: '#EAF3FF' },
  icon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF3FF' },
  label: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 15, color: colors.text.primary },
  description: { ...typography.styles.caption, color: colors.text.secondary, marginTop: 3 },
  footer: { flexGrow: 1, justifyContent: 'flex-end', paddingTop: spacing.lg },
  logout: { backgroundColor: '#FDEEEE' },
  pressed: { opacity: 0.7 },
});
