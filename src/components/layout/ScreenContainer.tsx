import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { SafeAreaView, ScrollView, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

type ScreenContainerProps = {
  children: ReactNode;
  scrollable?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  header?: ReactNode;
  backgroundColor?: string;
  floatingActionButton?: ReactNode;
};

export function ScreenContainer({
  children,
  scrollable = false,
  contentContainerStyle,
  header,
  backgroundColor = '#F3F6F9',
  floatingActionButton,
}: ScreenContainerProps) {
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor }]}>
      {header}

      {scrollable ? (
        <View style={styles.contentWrapper}>
          <ScrollView
            showsVerticalScrollIndicator={false}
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
    </SafeAreaView>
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
