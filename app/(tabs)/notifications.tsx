import { router } from 'expo-router';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { NotificationEmptyState } from '@/components/notifications/NotificationEmptyState';
import { NotificationItem } from '@/components/notifications/NotificationItem';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useNotifications, type AppNotification } from '@/contexts/NotificationsContext';
import { colors, fontFamily, spacing, typography } from '@/theme';

const groups: AppNotification['group'][] = ['Today', 'Earlier'];

export default function NotificationsScreen() {
  const { notifications, markAsRead, markAllAsRead, unreadCount } = useNotifications();

  const openNotification = (notification: AppNotification) => {
    markAsRead(notification.id);
    if (notification.kind === 'emergency') router.push('/emergency/evacuation');
    if (notification.kind === 'alert' && notification.targetId) router.push(`/alert-details?alertId=${notification.targetId}`);
    if (notification.kind === 'evacuation' && notification.targetId) router.push({ pathname: '/alert-details', params: { alertId: notification.targetId } });
    if (notification.kind === 'report' && notification.targetId) router.push({ pathname: '/report-details', params: { reportId: notification.targetId } });
    if (notification.kind === 'household') router.push('/household');
    if (notification.kind === 'system') router.push('/profile');
  };

  return (
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.default}>
      <View style={styles.inner}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>Notifications</Text>
          {unreadCount > 0 ? <TouchableOpacity accessibilityRole="button" onPress={markAllAsRead} hitSlop={8}><Text style={styles.markRead}>Mark all as read</Text></TouchableOpacity> : null}
        </View>
        {notifications.length === 0 ? <NotificationEmptyState /> : groups.map((group) => {
          const groupNotifications = notifications.filter((notification) => notification.group === group);
          if (!groupNotifications.length) return null;
          return <View key={group} style={styles.group}><Text style={styles.groupTitle}>{group}</Text><View style={styles.list}>{groupNotifications.map((notification) => <NotificationItem key={notification.id} notification={notification} onPress={() => openNotification(notification)} />)}</View></View>;
        })}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.md, paddingBottom: spacing.xl, paddingHorizontal: 18 },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.lg },
  title: { ...typography.styles.screenTitle, color: colors.text.primary, },
  markRead: { ...typography.styles.button, color: colors.primary, textAlign: 'right' },
  group: { marginBottom: spacing.lg },
  groupTitle: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.text.secondary, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: spacing.sm },
  list: { gap: spacing.sm },
});
