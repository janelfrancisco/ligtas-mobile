import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useLanguage } from '@/contexts/LanguageContext';
import { colors, fontFamily, radius } from '@/theme';

type Props = { active: boolean; officialActive: boolean; onSelect: (active: boolean) => void };
export function EmergencyModeToggle({ active, officialActive, onSelect }: Props) {
  const { width } = useWindowDimensions();
  const { t } = useLanguage();
  const compact = width < 360;
  const segmentWidth = compact ? 76 : 88;
  const reduceMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(active ? 1 : 0));
  useEffect(() => {
    Animated.timing(progress, { toValue: active ? 1 : 0, duration: reduceMotion ? 0 : 220, useNativeDriver: true }).start();
    return () => progress.stopAnimation();
  }, [active, progress, reduceMotion]);
  return <View style={styles.track}>
    <Animated.View pointerEvents="none" style={[styles.indicator, { width: segmentWidth, backgroundColor: active ? '#FEE2E2' : '#FFFFFF', transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, segmentWidth] }) }] }]} />
    {[false, true].map(emergency => <Pressable key={String(emergency)} accessibilityRole="button" accessibilityLabel={t(emergency ? 'Emergency' : 'Regular')} accessibilityState={{ selected: active === emergency, disabled: officialActive && !emergency }} accessibilityHint={t(officialActive ? 'Official Emergency Mode is active.' : 'Changes your view only')} disabled={officialActive && !emergency} onPress={() => onSelect(emergency)} style={[styles.button, { width: segmentWidth }]}>
      <Text style={[styles.text, compact && styles.compactText, active === emergency && { color: emergency ? '#B91C1C' : colors.primary }]}>{t(emergency ? 'Emergency' : 'Regular')}</Text>
    </Pressable>)}
  </View>;
}
const styles = StyleSheet.create({
  track: { flexDirection: 'row', alignItems: 'stretch', borderRadius: radius.full, backgroundColor: '#E2E8F0', padding: 3, flexShrink: 0 },
  indicator: { position: 'absolute', left: 3, top: 3, bottom: 3, borderRadius: radius.full, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  button: { minHeight: 32, paddingHorizontal: 4, paddingVertical: 5, justifyContent: 'center', alignItems: 'center', borderRadius: radius.full },
  text: { fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 18, color: colors.text.secondary, textAlign: 'center' },
  compactText: { fontSize: 11, lineHeight: 16 },
});
