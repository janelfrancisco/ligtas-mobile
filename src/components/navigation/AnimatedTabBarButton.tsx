import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarButtonProps } from 'expo-router/js-tabs';
import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

type AnimatedTabBarButtonProps = Pick<
  BottomTabBarButtonProps,
  'accessibilityState' | 'onPress' | 'onLongPress' | 'testID' | 'accessibilityLabel'
> & {
  icon: IconName;
  label: string;
  routeName: 'home' | 'map' | 'alerts' | 'reports' | 'preparedness';
};

const ACTIVE_CIRCLE_SIZE = 46;
const ACTIVE_LIFT = 13;

export function AnimatedTabBarButton({
  accessibilityState,
  icon,
  label,
  routeName,
  onPress,
  onLongPress,
  testID,
  accessibilityLabel,
}: AnimatedTabBarButtonProps) {
  const pathname = usePathname();
  // The route is the single source of truth. This keeps the selected visual
  // mounted and correct while Expo Router switches the tab content on Android.
  const isActive = pathname === `/${routeName}` || pathname.endsWith(`/${routeName}`);
  const [progress] = useState(() => new Animated.Value(isActive ? 1 : 0));

  useEffect(() => {
    const targetValue = isActive ? 1 : 0;
    const animation = Animated.timing(progress, {
      toValue: targetValue,
      duration: 240,
      useNativeDriver: true,
    });

    animation.start(({ finished }) => {
      // Always settle at the route's final state. If another tab is selected,
      // its effect starts a new animation from the current value instead.
      if (finished) progress.setValue(targetValue);
    });

    return () => animation.stop();
  }, [isActive, progress]);

  const activeOpacity = progress;
  const inactiveOpacity = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const lift = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -ACTIVE_LIFT] });
  const circleScale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] });
  const iconScale = progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ ...accessibilityState, selected: isActive }}
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <View style={styles.iconArea} pointerEvents="none">
        <Animated.View style={[styles.inactiveIcon, { opacity: inactiveOpacity }]}>
          <Ionicons name={icon} size={22} color={colors.text.secondary} />
        </Animated.View>

        <Animated.View
          style={[
            styles.activeCircle,
            { opacity: activeOpacity, transform: [{ translateY: lift }, { scale: circleScale }] },
          ]}
        >
          <Animated.View style={{ transform: [{ scale: iconScale }] }}>
            <Ionicons name={icon} size={22} color={colors.text.inverse} />
          </Animated.View>
        </Animated.View>
      </View>

      <View style={styles.labelArea} pointerEvents="none">
        <Animated.View style={[styles.labelLayer, { opacity: inactiveOpacity }]}>
          <Text style={styles.inactiveLabel}>{label}</Text>
        </Animated.View>
        <Animated.View style={[styles.labelLayer, { opacity: activeOpacity }]}>
          <Text style={styles.activeLabel}>{label}</Text>
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.9,
  },
  iconArea: {
    width: ACTIVE_CIRCLE_SIZE,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inactiveIcon: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeCircle: {
    position: 'absolute',
    width: ACTIVE_CIRCLE_SIZE,
    height: ACTIVE_CIRCLE_SIZE,
    borderRadius: ACTIVE_CIRCLE_SIZE / 2,
    borderWidth: 3,
    borderColor: colors.text.inverse,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 5,
    elevation: 5,
  },
  labelArea: {
    height: 17,
    width: '100%',
    position: 'relative',
  },
  labelLayer: {
    position: 'absolute',
    width: '100%',
    alignItems: 'center',
  },
  inactiveLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    lineHeight: 14,
    color: colors.text.secondary,
  },
  activeLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 11,
    lineHeight: 14,
    color: colors.primary,
  },
});
