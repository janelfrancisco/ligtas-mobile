import { useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useLanguage } from '@/contexts/LanguageContext';

import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';
import { evacuationCenterColor, roadStatusColors } from './mapStatusColors';

const legendItems = [
  { label: 'Reported flooding', color: roadStatusColors.FLOODED },
  { label: 'Passable', color: roadStatusColors.PASSABLE },
  { label: 'Limited', color: roadStatusColors.LIMITED },
  { label: 'Not Passable', color: roadStatusColors['NOT PASSABLE'] },
  { label: 'Evac Center', color: evacuationCenterColor },
  { label: 'Full center', color: '#dc2626' },
  { label: 'Unavailable center', color: '#64748b' },
] as const;

/** A retractable map key that keeps the map unobstructed by default. */
export function MapLegend() {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const [visibility] = useState(() => new Animated.Value(0));
  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    Animated.timing(visibility, { toValue: next ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  };

  return (
    <View style={styles.root} pointerEvents="box-none">
      {expanded ? <Pressable style={styles.dismissArea} onPress={toggle} accessibilityLabel={t('Close map legend')} /> : null}
      <Pressable style={styles.button} onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded }}>
        <Text style={styles.buttonIcon}>⌖</Text>
        <Text style={styles.buttonText}>Legend</Text>
      </Pressable>
      {expanded ? (
        <Animated.View style={[styles.legend, { opacity: visibility, transform: [{ scale: visibility }] }]}>
          {legendItems.map((item) => (
            <View key={item.label} style={styles.item}>
              <View style={[styles.dot, { backgroundColor: item.color }]} />
              <Text style={styles.label}>{item.label}</Text>
            </View>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, zIndex: 3, pointerEvents: 'box-none' },
  dismissArea: { ...StyleSheet.absoluteFill },
  button: { position: 'absolute', top: spacing.md, right: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.background.elevated, borderRadius: radius.full, paddingHorizontal: 11, paddingVertical: 8, ...shadows.md },
  buttonIcon: { color: colors.primary, fontSize: 15 },
  buttonText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 18, color: colors.text.primary },
  legend: { position: 'absolute', top: 54, right: spacing.md, backgroundColor: colors.background.elevated, borderRadius: radius.md, padding: spacing.sm, gap: 6, ...shadows.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  label: { ...typography.styles.caption, fontFamily: fontFamily.medium, color: colors.text.secondary, fontSize: 13, lineHeight: 17 },
});
