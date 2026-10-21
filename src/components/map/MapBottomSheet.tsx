import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';

import { colors, radius, shadows } from '@/theme';

type MapBottomSheetProps = {
  children: ReactNode;
  /** Used by detail content: a downward swipe also returns to the list. */
  onSwipeDown?: () => void;
  isDetail?: boolean;
  collapsedHeight?: number;
  handleContent?: ReactNode;
  floatingAction?: ReactNode;
};

/** A map-attached sheet with collapsed, half, and full-height snap points. */
export function MapBottomSheet({ children, onSwipeDown, isDetail = false, collapsedHeight = 94, handleContent, floatingAction }: MapBottomSheetProps) {
  const [availableHeight, setAvailableHeight] = useState(0);
  const [translateY] = useState(() => new Animated.Value(0));
  const currentTranslate = useRef(0);
  const hasMeasured = useRef(false);
  const wasDetail = useRef(false);
  const dragStart = useRef(0);

  const snaps = useMemo(() => {
    // Keep roughly one quarter of the map visible, even at the largest snap point.
    const full = Math.max(300, Math.round(availableHeight * 0.78));
    const collapsed = collapsedHeight;
    // The tab control plus four to five compact rows fit comfortably at this point.
    const half = Math.min(full - 1, Math.max(360, Math.round(full * 0.7)));
    return { collapsed: full - collapsed, half: full - half, full: 0, sheetHeight: full };
  }, [availableHeight, collapsedHeight]);

  const animateTo = useCallback((target: number) => {
    currentTranslate.current = target;
    Animated.spring(translateY, { toValue: target, useNativeDriver: true, damping: 22, stiffness: 220, mass: 0.75 }).start();
  }, [translateY]);

  useEffect(() => {
    if (isDetail && !wasDetail.current && hasMeasured.current && currentTranslate.current > snaps.half) {
      animateTo(snaps.half);
    }
    wasDetail.current = isDetail;
  }, [animateTo, isDetail, snaps.half]);

  // PanResponder registers these callbacks; refs are read only during gestures.
  // eslint-disable-next-line react-hooks/refs
  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 3,
    onPanResponderGrant: () => { dragStart.current = currentTranslate.current; },
    onPanResponderMove: (_, gesture) => {
      const next = Math.max(snaps.full, Math.min(snaps.collapsed, dragStart.current + gesture.dy));
      translateY.setValue(next);
    },
    onPanResponderRelease: (_, gesture) => {
      if (isDetail && onSwipeDown && gesture.dy > 72) {
        onSwipeDown();
      }
      const next = dragStart.current + gesture.dy + gesture.vy * 140;
      const target = [snaps.full, snaps.half, snaps.collapsed].reduce((closest, point) => (
        Math.abs(point - next) < Math.abs(closest - next) ? point : closest
      ));
      animateTo(target);
    },
    onPanResponderTerminate: () => animateTo(dragStart.current),
  }), [animateTo, isDetail, onSwipeDown, snaps, translateY]);

  const handleLayout = (height: number) => {
    if (height <= 0) return;
    setAvailableHeight(height);
    const nextFull = Math.max(300, Math.round(height * 0.78));
    const nextCollapsed = nextFull - collapsedHeight;
    if (!hasMeasured.current) {
      hasMeasured.current = true;
      currentTranslate.current = nextCollapsed;
      translateY.setValue(nextCollapsed);
    }
  };

  return (
    <View style={styles.root} pointerEvents="box-none" onLayout={(event) => handleLayout(event.nativeEvent.layout.height)}>
      {availableHeight > 0 ? (
        <Animated.View style={[styles.sheet, { height: snaps.sheetHeight, transform: [{ translateY }] }]}>
          <View style={[styles.handleArea, handleContent ? { height: collapsedHeight } : null]} {...panResponder.panHandlers}>
            <View style={styles.handle} />
            {handleContent}
          </View>
          <View style={styles.content}>{children}</View>
        </Animated.View>
      ) : null}
      {availableHeight > 0 && floatingAction ? <Animated.View pointerEvents="box-none" style={[styles.floatingAction, { bottom: snaps.sheetHeight + 12, transform: [{ translateY }] }]}>{floatingAction}</Animated.View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', overflow: 'hidden' },
  sheet: {
    backgroundColor: colors.background.elevated,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: 18,
    ...shadows.lg,
  },
  handleArea: { height: 44, alignItems: 'center', justifyContent: 'center', gap: 8 },
  floatingAction: { position: 'absolute', right: 16, maxWidth: '90%' },
  handle: { width: 42, height: 4, borderRadius: radius.full, backgroundColor: colors.border.strong },
  content: { flex: 1, minHeight: 0 },
});
