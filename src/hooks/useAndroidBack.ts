import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { BackHandler } from 'react-native';

// Consume Back only for an in-screen step. Otherwise let navigation pop its history.
export function useAndroidBack(onBack: () => boolean) {
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', onBack);
    return () => subscription.remove();
  }, [onBack]));
}
