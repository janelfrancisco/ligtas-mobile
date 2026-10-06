import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { colors } from '@/theme';

type FloatingActionButtonProps = {
  icon: ReactNode;
  onPress?: () => void;
  bottom?: number;
  right?: number;
};

export function FloatingActionButton({
  icon,
  onPress = () => {},
  bottom = 24,
  right = 20,
}: FloatingActionButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Submit report"
      style={[
        styles.fab,
        {
          bottom,
          right,
        },
      ]}
      onPress={onPress}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: colors.background.default,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
});
