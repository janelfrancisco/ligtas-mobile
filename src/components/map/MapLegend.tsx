import { useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';

const legendItems = [
  { label: 'Passable', color: colors.success },
  { label: 'Not Passable', color: colors.danger },
  { label: 'Limited', color: colors.warning },
  { label: 'Flooded road', color: colors.primary },
  { label: 'Evac Center', color: colors.primary },
  { label: 'Your location', color: colors.primary },
] as const;

/** A retractable map key that keeps the map unobstructed by default. */
export function MapLegend() {
  const [expanded, setExpanded] = useState(false);
  const visibility = useRef(new Animated.Value(0)).current;
  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    Animated.timing(visibility, { toValue: next ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  };

  return (
    <View style={styles.root} pointerEvents="box-none">
      {expanded ? <Pressable style={styles.dismissArea} onPress={toggle} accessibilityLabel="Close map legend" /> : null}
      <Pressable style={styles.button} onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded }}>
        <Text style={styles.buttonIcon}>⌖</Text>
        <Text style={styles.buttonText}>Legend</Text>
      </Pressable>
      {expanded ? (
        <Animated.View style={[styles.legend, { opacity: visibility, transform: [{ scale: visibility }] }]} accessible accessibilityLabel="Map legend">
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
  root: { ...StyleSheet.absoluteFillObject, zIndex: 3, pointerEvents: 'box-none' },
  dismissArea: { ...StyleSheet.absoluteFillObject },
  button: { position: 'absolute', top: spacing.md, right: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.background.elevated, borderRadius: radius.full, paddingHorizontal: 11, paddingVertical: 8, ...shadows.md },
  buttonIcon: { color: colors.primary, fontSize: 15 },
  buttonText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 18, color: colors.text.primary },
  legend: { position: 'absolute', top: 54, right: spacing.md, backgroundColor: colors.background.elevated, borderRadius: radius.md, padding: spacing.sm, gap: 6, ...shadows.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  label: { ...typography.styles.caption, fontFamily: fontFamily.medium, color: colors.text.secondary, fontSize: 13, lineHeight: 17 },
});
