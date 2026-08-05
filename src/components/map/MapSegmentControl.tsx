import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export type MapTab = 'evacuation-centers' | 'roads';

type MapSegmentControlProps = {
  value: MapTab;
  onChange: (tab: MapTab) => void;
};

const options: { label: string; value: MapTab; icon: string }[] = [
  { label: 'Evac Centers', value: 'evacuation-centers', icon: '⌂' },
  { label: 'Roads', value: 'roads', icon: '▤' },
];

export function MapSegmentControl({ value, onChange }: MapSegmentControlProps) {
  return (
    <View style={styles.control}>
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.option, selected && styles.optionSelected]}
            onPress={() => onChange(option.value)}
          >
            <Text style={[styles.icon, selected && styles.labelSelected]}>{option.icon}</Text>
            <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  control: {
    flexDirection: 'row',
    backgroundColor: colors.surface.elevated,
    borderRadius: radius.md,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  option: {
    flex: 1,
    minHeight: 36,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  optionSelected: { backgroundColor: colors.primary },
  icon: { color: colors.text.secondary, fontSize: 15 },
  label: { ...typography.styles.button, fontFamily: fontFamily.bold, fontSize: 14, color: colors.text.secondary },
  labelSelected: { color: colors.text.inverse },
});
