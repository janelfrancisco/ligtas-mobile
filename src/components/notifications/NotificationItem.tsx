import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import type { AppNotification, NotificationKind } from '@/contexts/NotificationsContext';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

const iconByKind: Record<NotificationKind, keyof typeof Ionicons.glyphMap> = {
  emergency: 'alert-circle-outline',
  alert: 'warning-outline',
  evacuation: 'home-outline',
  report: 'document-text-outline',
  household: 'people-outline',
  system: 'person-circle-outline',
};

export function NotificationItem({ notification, onPress }: { notification: AppNotification; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${notification.title}. ${notification.message}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, !notification.read && styles.unreadCard, pressed && styles.pressed]}
    >
      <View style={[styles.iconWrap, !notification.read && styles.unreadIconWrap]}>
        <Ionicons name={iconByKind[notification.kind]} size={21} color={notification.read ? colors.text.secondary : colors.primary} />
      </View>
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>{notification.title}</Text>
          {!notification.read ? <View style={styles.unreadDot} /> : null}
        </View>
        <Text style={styles.message}>{notification.message}</Text>
        <Text style={styles.timestamp}>{notification.timestamp}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface.default, borderWidth: 1, borderColor: colors.border.default },
  unreadCard: { backgroundColor: '#F5F9FF', borderColor: '#D9E7FF' },
  pressed: { opacity: 0.78 },
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface.elevated },
  unreadIconWrap: { backgroundColor: '#E8F0FF' },
  copy: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.styles.button, fontFamily: fontFamily.semibold, color: colors.text.primary, flexShrink: 1 },
  unreadDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  message: { ...typography.styles.caption, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19, color: colors.text.secondary, marginTop: 3 },
  timestamp: { ...typography.styles.caption, color: colors.text.disabled, marginTop: spacing.sm },
});
