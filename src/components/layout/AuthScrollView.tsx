import { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, ScrollView, StyleSheet, TextInput, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '@/theme';

export function AuthScrollView({ children, contentContainerStyle }: Pick<ScrollViewProps, 'children' | 'contentContainerStyle'>) {
  const { top, bottom } = useSafeAreaInsets();
  const [formHeight, setFormHeight] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null!);
  const viewportHeight = useRef(0);
  const offset = useRef(0);
  const frame = useRef<number | null>(null);
  const overlap = keyboardHeight && Math.max(0, formHeight + top + bottom + keyboardHeight - Dimensions.get('screen').height);

  const revealFocusedField = useCallback(() => {
    if (Platform.OS !== 'android') return;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      const field = TextInput.State.currentlyFocusedInput();
      if (!field || !content.current || !viewportHeight.current) return;
      field.measureLayout(content.current, (_x, y, _width, height) => {
        if (field !== TextInput.State.currentlyFocusedInput()) return;
        if (y < offset.current) scroll.current?.scrollTo({ y: Math.max(0, y - spacing.md), animated: false });
        else if (y + height + spacing.md > offset.current + viewportHeight.current) {
          scroll.current?.scrollTo({ y: y + height + spacing.md - viewportHeight.current, animated: false });
        }
      });
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) => {
      setKeyboardHeight(endCoordinates.height);
      revealFocusedField();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove(); hide.remove();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [revealFocusedField]);

  return <View style={styles.viewport} onFocus={revealFocusedField} onLayout={({ nativeEvent }) => setFormHeight(nativeEvent.layout.height)}>
    <ScrollView ref={scroll} innerViewRef={content} contentContainerStyle={contentContainerStyle}
      style={[styles.viewport, { marginBottom: overlap }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
      onScroll={({ nativeEvent }) => { offset.current = nativeEvent.contentOffset.y; }} scrollEventThrottle={16}
      onLayout={({ nativeEvent }) => { viewportHeight.current = nativeEvent.layout.height; revealFocusedField(); }}>
      {children}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({ viewport: { flex: 1 } });
