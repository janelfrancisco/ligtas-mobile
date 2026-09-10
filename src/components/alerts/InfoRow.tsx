import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, spacing, typography } from '@/theme';

type InfoRowProps = {
  label: string;
  value: string;
  icon: ComponentProps<typeof Ionicons>['name'];
};

export function InfoRow({ label, value, icon }: InfoRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.iconContainer}>
        <Ionicons name={icon} size={19} color={colors.primary} />
      </View>
      <View style={styles.content}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  iconContainer: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF3FF',
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  label: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    color: colors.text.secondary,
    marginBottom: 2,
  },
  value: {
    ...typography.styles.body,
    fontFamily: fontFamily.semibold,
    color: colors.text.primary,
  },
});
