import { ExpandableAlertMessage } from '@/components/alerts/ExpandableAlertMessage';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export type AlertCategory = 'Critical' | 'Weather' | 'Community';

export type AlertCardData = {
  id: string;
  displayId?: string;
  category: AlertCategory;
  title: string;
  description: string;
  source: 'PAGASA' | 'MDRRMO' | 'LGU';
  timestamp: string;
};

type AlertCardProps = AlertCardData & {
  onPress: (alert: AlertCardData) => void;
};

type AlertAppearance = {
  backgroundColor: string;
  borderColor: string;
  iconColor: string;
  icon: ComponentProps<typeof Ionicons>['name'];
};

const appearances: Record<AlertCategory, AlertAppearance> = {
  Critical: {
    backgroundColor: '#FDEEEE',
    borderColor: '#F9D9D5',
    iconColor: colors.danger,
    icon: 'alert-circle-outline',
  },
  Weather: {
    backgroundColor: '#FFF4E5',
    borderColor: '#F7E2CE',
    iconColor: '#D97706',
    icon: 'rainy-outline',
  },
  Community: {
    backgroundColor: '#EAF3FF',
    borderColor: '#D5E6FF',
    iconColor: colors.primary,
    icon: 'people-outline',
  },
};

export function AlertCard({ id, displayId, category, title, description, source, timestamp, onPress }: AlertCardProps) {
  const appearance = appearances[category];
  const alert = { id, displayId, category, title, description, source, timestamp };

  return (
    <Pressable accessibilityRole="button" onPress={() => onPress(alert)} style={({ pressed }) => pressed && styles.pressed}>
      <BaseCard style={[styles.card, { borderColor: appearance.borderColor }]} backgroundColor={appearance.backgroundColor}>
        <View style={styles.row}>
          <View style={[styles.iconContainer, { backgroundColor: `${appearance.iconColor}1A` }]}>
            <Ionicons name={appearance.icon} size={22} color={appearance.iconColor} />
          </View>
          <View style={styles.content}>
            <Text style={[styles.title, { color: appearance.iconColor }]}>{title}</Text>
            <Text style={styles.recordId}>{displayId || id}</Text>
            <ExpandableAlertMessage style={styles.description} message={description} />
            <Text style={styles.meta}>{source} {'\u2022'} {timestamp}</Text>
          </View>
        </View>
      </BaseCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: radius.md,
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconContainer: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  content: {
    flex: 1,
  },
  title: {
    ...typography.styles.body,
    fontFamily: fontFamily.semibold,
    marginBottom: spacing.xs,
  },
  description: {
    ...typography.styles.caption,
    fontFamily: fontFamily.regular,
    color: colors.text.primary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  recordId: { ...typography.styles.caption, fontSize: 10, color: colors.text.disabled, marginBottom: spacing.xs },
  meta: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    color: colors.text.secondary,
  },
  pressed: {
    opacity: 0.88,
  },
});
