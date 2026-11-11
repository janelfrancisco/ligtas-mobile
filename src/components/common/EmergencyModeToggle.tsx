import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { colors, fontFamily, radius } from '@/theme';

type Props = { active: boolean; onSelect: (active: boolean) => void };
export function EmergencyModeToggle({ active, onSelect }: Props) {
  const { width } = useWindowDimensions();
  const compact = width < 360;
  const segmentWidth = compact ? 76 : 88;
  const reduceMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(active ? 1 : 0));
  const busy = useRef(false);
  const [pending, setPending] = useState<boolean | null>(null);
  const displayed = pending ?? active;
  useEffect(() => {
    Animated.timing(progress, { toValue: active ? 1 : 0, duration: reduceMotion ? 0 : 220, useNativeDriver: true }).start();
    return () => progress.stopAnimation();
  }, [active, progress, reduceMotion]);
  const select = (next: boolean) => {
    if (busy.current) return;
    if (next === active) {
      onSelect(next);
      return;
    }
    busy.current = true;
    setPending(next);
    Animated.timing(progress, { toValue: next ? 1 : 0, duration: reduceMotion ? 0 : 220, useNativeDriver: true }).start(({ finished }) => {
      busy.current = false;
      if (!finished) return;
      setPending(null);
      onSelect(next);
    });
  };
  return <View style={styles.track}>
    <Animated.View pointerEvents="none" style={[styles.indicator, { width: segmentWidth, backgroundColor: displayed ? '#FEE2E2' : '#FFFFFF', transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, segmentWidth] }) }] }]} />
    {[false, true].map(emergency => <Pressable key={String(emergency)} accessibilityRole="button" accessibilityLabel={emergency ? 'Emergency' : 'Regular'} accessibilityState={{ selected: displayed === emergency, disabled: pending !== null }} accessibilityHint="Changes your view only; the official emergency status is unchanged" disabled={pending !== null} onPress={() => select(emergency)} style={[styles.button, { width: segmentWidth }]}>
      <Text style={[styles.text, compact && styles.compactText, displayed === emergency && { color: emergency ? '#B91C1C' : colors.primary }]}>{emergency ? 'Emergency' : 'Regular'}</Text>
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
