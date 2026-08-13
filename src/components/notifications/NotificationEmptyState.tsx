import { Ionicons } from '@expo/vector-icons';

import { EmptyState } from '@/components/common/EmptyState';
import { colors } from '@/theme';

export function NotificationEmptyState() {
  return <EmptyState title="No notifications yet" description="Important updates and activity will appear here." icon={<Ionicons name="notifications-outline" size={28} color={colors.text.secondary} />} />;
}
