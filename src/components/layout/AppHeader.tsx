import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  onNotificationPress = () => {},
}: AppHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.header, { paddingTop: insets.top }]}>
      {showMenu ? (
        <Pressable style={styles.menuButton} onPress={onMenuPress}>
          <Ionicons name="menu" size={26} color={colors.text.inverse} />
        </Pressable>
      ) : (
        <View style={styles.placeholder} />
      )}

      <Text style={styles.brand}>{title}</Text>

      {showModeToggle ? (
        <View style={styles.modeToggle}>
          <Pressable style={[styles.modeButton, styles.modeButtonActive]} onPress={() => {}}>
            <Text style={[styles.modeText, styles.modeTextActive]}>Regular</Text>
          </Pressable>
          <Pressable style={styles.modeButton} onPress={() => {}}>
            <Text style={styles.modeText}>Emergency</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.placeholderToggle} />
      )}

      {showNotifications ? (
        <Pressable style={styles.notifyButton} onPress={onNotificationPress}>
          <Ionicons name="notifications-outline" size={20} color={colors.text.inverse} />
        </Pressable>
      ) : (
        <View style={styles.placeholder} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingBottom: 12,
    minHeight: 58,
    gap: 8,
  },
  menuButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 28,
    lineHeight: 30,
    color: colors.text.inverse,
    marginRight: 8,
  },
  modeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.full,
    backgroundColor: '#E2E8F0',
    padding: 4,
    marginLeft: 'auto',
    marginRight: 8,
    flexShrink: 1,
  },
  modeButton: {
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
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: {
    width: 32,
    height: 32,
  },
  placeholderToggle: {
    width: 120,
    height: 36,
  },
});
