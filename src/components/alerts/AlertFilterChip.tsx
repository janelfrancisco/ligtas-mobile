import { Pressable, StyleSheet } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export type AlertFilter = 'All' | 'Critical' | 'Weather' | 'Community';

type AlertFilterChipProps = {
  label: AlertFilter;
  selected: boolean;
  onPress: () => void;
};

export function AlertFilterChip({ label, selected, onPress }: AlertFilterChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.selectedChip, pressed && styles.pressed]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.full,
    backgroundColor: colors.neutral[100],
    marginRight: spacing.sm,
  },
  selectedChip: {
    backgroundColor: colors.primary,
  },
  label: {
    ...typography.styles.button,
    fontFamily: fontFamily.medium,
    color: colors.text.secondary,
  },
  selectedLabel: {
    color: colors.text.inverse,
  },
  pressed: {
    opacity: 0.85,
  },
});
