import React from 'react';
import { Pressable, StyleSheet, View, ViewStyle, TextStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, radius, spacing, typography } from '@/theme';

export interface CheckboxProps {
  label?: string;
  checked?: boolean;
  onToggle?: () => void;
  style?: ViewStyle;
  labelStyle?: TextStyle;
}

export function Checkbox({ label, checked = false, onToggle, style, labelStyle }: CheckboxProps) {
  return (
    <Pressable onPress={onToggle} style={[styles.container, style]} accessibilityRole="checkbox" accessibilityState={{ checked }}>
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? <Ionicons name="checkmark" size={12} color={colors.text.inverse} /> : null}
      </View>
      {label ? <Text style={[styles.label, labelStyle]}>{label}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  box: {
    width: 16,
    height: 16,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.default,
  },
  boxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  label: {
    ...typography.styles.body,
    color: colors.text.primary,
  },
});
