import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { colors, fontFamily, spacing, typography } from '@/theme';

type MapDetailBottomSheetProps = { children: ReactNode; onBackToList: () => void };

/** Detail content rendered inside MapBottomSheet, preserving its current snap position. */
export function MapDetailBottomSheet({ children, onBackToList }: MapDetailBottomSheetProps) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(14));

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start();
  }, [opacity, translateY]);

  return (
    <Animated.View style={[styles.content, { opacity, transform: [{ translateY }] }]}>
      <Pressable onPress={onBackToList} style={styles.backButton} accessibilityRole="button">
        <Text style={styles.backText}>‹  Back to List</Text>
      </Pressable>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.lg }}>{children}</ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingBottom: spacing.lg },
  backButton: { alignSelf: 'flex-start', paddingVertical: spacing.sm, marginBottom: spacing.xs },
  backText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 18, color: colors.primary },
});
