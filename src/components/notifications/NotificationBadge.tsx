import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

export function NotificationBadge({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return <View accessibilityLabel="Unread notifications" style={styles.dot} />;
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.warning,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
});
