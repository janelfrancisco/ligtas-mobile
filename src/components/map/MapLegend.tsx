import { useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useLanguage } from '@/contexts/LanguageContext';

import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';
import { evacuationCenterColor, roadStatusColors } from './mapStatusColors';

const legendSections = [
  { title: 'Flood Reports', items: [{ label: 'Reported Flood', color: roadStatusColors.FLOODED }] },
  { title: 'Road Conditions', items: [
    { label: 'Passable', color: roadStatusColors.PASSABLE },
    { label: 'Limited', color: roadStatusColors.LIMITED },
    { label: 'Not Passable', color: roadStatusColors['NOT PASSABLE'] },
  ] },
  { title: 'Evacuation Centers', items: [
    { label: 'Available', color: evacuationCenterColor },
    { label: 'Full', color: '#dc2626' },
    { label: 'Unavailable', color: '#64748b' },
  ] },
] as const;
const controlGutter = spacing.md + 44 + spacing.sm;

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
        <View style={styles.legendPlacement} pointerEvents="box-none">
          <Animated.View style={[styles.legend, { opacity: visibility, transform: [{ scale: visibility }] }]}>
            <ScrollView style={styles.legendScroll} contentContainerStyle={styles.legendContent} showsVerticalScrollIndicator>
              {legendSections.map((section, index) => (
                <View key={section.title} style={[styles.section, index > 0 && styles.sectionDivider]}>
                  <Text accessibilityRole="header" style={styles.heading}>{section.title}</Text>
                  {section.items.map(item => <View key={item.label} style={styles.item}>
                    <View style={[styles.dot, { backgroundColor: item.color }]} />
                    <Text style={styles.label}>{item.label}</Text>
                  </View>)}
                </View>
              ))}
            </ScrollView>
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, zIndex: 3, pointerEvents: 'box-none' },
  dismissArea: { ...StyleSheet.absoluteFill, left: controlGutter, right: controlGutter },
  button: { position: 'absolute', top: spacing.md, right: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.background.elevated, borderRadius: radius.full, paddingHorizontal: 11, paddingVertical: 8, ...shadows.md },
  buttonIcon: { color: colors.primary, fontSize: 15 },
  buttonText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 18, color: colors.text.primary },
  legendPlacement: { position: 'absolute', top: 54, left: controlGutter, right: controlGutter, bottom: spacing.md, alignItems: 'flex-end' },
  legend: { width: 208, maxWidth: '100%', maxHeight: '100%', backgroundColor: colors.background.elevated, borderRadius: radius.md, ...shadows.md },
  legendScroll: { flexGrow: 0, flexShrink: 1 },
  legendContent: { padding: spacing.sm },
  section: { gap: 5 },
  sectionDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border.default, marginTop: spacing.sm, paddingTop: spacing.sm },
  heading: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.text.primary, fontSize: 12, lineHeight: 17 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: radius.full },
  label: { ...typography.styles.caption, fontFamily: fontFamily.medium, color: colors.text.secondary, fontSize: 13, lineHeight: 17, flexShrink: 1 },
});
