import { CompactAlertCard } from './CompactAlertCard';
import type { StyleProp, ViewStyle } from 'react-native';
import { useNotifications } from '@/contexts/NotificationsContext';

export type AlertCategory = 'Critical' | 'Weather' | 'Community';

export type AlertCardData = {
  id: string;
  displayId?: string;
  category: AlertCategory;
  title: string;
  description: string;
  source: 'PAGASA' | 'MDRRMO' | 'LGU';
  timestamp: string;
  publishedAt?: number | null;
  status?: 'Active' | 'Expired';
};

type AlertCardProps = AlertCardData & {
  onPress: (alert: AlertCardData) => void;
  style?: StyleProp<ViewStyle>;
};

export function AlertCard({ onPress, style, ...alert }: AlertCardProps) {
  const { isRead, markAsRead } = useNotifications();
  const key = `alert:${alert.id}`;
  return <CompactAlertCard {...alert} style={style} unread={!isRead(key)} expired={alert.status === 'Expired'} tone={alert.category === 'Critical' ? 'critical' : alert.category === 'Weather' ? 'warning' : 'info'} onPress={() => { markAsRead(key); onPress(alert); }} />;
}
