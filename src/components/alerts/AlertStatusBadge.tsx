import { StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export type AlertStatus = 'Active' | 'Monitoring' | 'Resolved' | 'Expired';

type AlertStatusBadgeProps = {
  status: AlertStatus;
};

const statusStyles: Record<AlertStatus, { backgroundColor: string; color: string }> = {
  Expired: { backgroundColor: '#E5E7EB', color: '#4B5563' },
  Active: { backgroundColor: '#FDEEEE', color: colors.danger },
  Monitoring: { backgroundColor: '#FFF4E5', color: '#D97706' },
  Resolved: { backgroundColor: '#EAF9EF', color: colors.success },
};

export function AlertStatusBadge({ status }: AlertStatusBadgeProps) {
  const statusStyle = statusStyles[status];

  return (
    <View style={[styles.badge, { backgroundColor: statusStyle.backgroundColor }]}>
      <View style={[styles.indicator, { backgroundColor: statusStyle.color }]} />
      <Text style={[styles.label, { color: statusStyle.color }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  indicator: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    marginRight: 6,
  },
  label: {
    ...typography.styles.caption,
    fontFamily: fontFamily.semibold,
  },
});
