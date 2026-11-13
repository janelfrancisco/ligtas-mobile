import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme';

type ScreenContainerProps = {
  children: ReactNode;
  scrollable?: boolean;
  bottomSafeArea?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  header?: ReactNode;
  backgroundColor?: string;
  floatingActionButton?: ReactNode;
};

export function ScreenContainer({
  children,
  scrollable = false,
  bottomSafeArea = true,
  contentContainerStyle,
  header,
  backgroundColor = '#F3F6F9',
  floatingActionButton,
}: ScreenContainerProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.safeArea, {
      backgroundColor,
      paddingTop: header ? 0 : insets.top,
      paddingLeft: insets.left,
      paddingRight: insets.right,
      paddingBottom: bottomSafeArea ? insets.bottom : 0,
    }]}>
      {header}

      {scrollable ? (
        <View style={styles.contentWrapper}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="never"
            automaticallyAdjustContentInsets={false}
            keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets
            contentContainerStyle={contentContainerStyle}
            style={[styles.scrollView, { backgroundColor }]}
          >
            {children}
          </ScrollView>
          {floatingActionButton ? <View style={styles.fabContainer}>{floatingActionButton}</View> : null}
        </View>
      ) : (
        <View style={[styles.content, { backgroundColor }, contentContainerStyle]}>
          {children}
          {floatingActionButton ? <View style={styles.fabContainer}>{floatingActionButton}</View> : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  contentWrapper: {
    flex: 1,
    position: 'relative',
  },
  scrollView: {
    flex: 1,
    backgroundColor: colors.background.default,
  },
  content: {
    flex: 1,
    backgroundColor: colors.background.default,
  },
  fabContainer: {
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
});
