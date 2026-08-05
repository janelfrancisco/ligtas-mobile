import { type ReactNode, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';

import { colors, radius, shadows } from '@/theme';

type MapBottomSheetProps = { children: ReactNode };

/** A dependency-free, two-snap-point sheet for map content and future detail views. */
export function MapBottomSheet({ children }: MapBottomSheetProps) {
  const [height, setHeight] = useState(236);
  const [availableHeight, setAvailableHeight] = useState(520);
  const dragStart = useRef(236);
  const collapsedHeight = 236;
  const expandedHeight = Math.max(collapsedHeight, Math.min(availableHeight - 24, 520));

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 3,
    onPanResponderGrant: () => { dragStart.current = height; },
    onPanResponderMove: (_, gesture) => {
      setHeight(Math.max(collapsedHeight, Math.min(expandedHeight, dragStart.current - gesture.dy)));
    },
    onPanResponderRelease: (_, gesture) => {
      const nextHeight = dragStart.current - gesture.dy;
      setHeight(nextHeight > (collapsedHeight + expandedHeight) / 2 ? expandedHeight : collapsedHeight);
    },
  }), [expandedHeight, height]);

  return (
    <View style={styles.root} pointerEvents="box-none" onLayout={(event) => setAvailableHeight(event.nativeEvent.layout.height)}>
      <View style={[styles.sheet, { height }]}>
        <View style={styles.handleArea} {...panResponder.panHandlers}>
          <View style={styles.handle} />
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background.elevated,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 18,
    ...shadows.lg,
  },
  handleArea: { alignItems: 'center', paddingTop: 9, paddingBottom: 7 },
  handle: { width: 42, height: 4, borderRadius: radius.full, backgroundColor: colors.border.strong },
});
