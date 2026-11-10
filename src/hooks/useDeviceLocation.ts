import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { type DeviceLocation, type DeviceLocationStatus } from '@/services/deviceLocation';

export function useDeviceLocation(enabled = true) {
  const [location, setLocation] = useState<DeviceLocation | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [status, setStatus] = useState<DeviceLocationStatus>('checking');

  useFocusEffect(useCallback(() => {
    if (!enabled) return undefined;
    let focused = true;
    let permissionGranted = false;
    let subscription: Location.LocationSubscription | null = null;
    let appState: AppStateStatus = AppState.currentState;

    const applyPosition = (position: Location.LocationObject) => {
      const { latitude, longitude, accuracy: nextAccuracy } = position.coords;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
        || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
        setLocation(null);
        setAccuracy(null);
        setStatus('unavailable');
        return;
      }
      setLocation({ latitude, longitude });
      const numericAccuracy = typeof nextAccuracy === 'number' && Number.isFinite(nextAccuracy) && nextAccuracy >= 0 ? nextAccuracy : null;
      setAccuracy(numericAccuracy);
      setStatus(numericAccuracy !== null && numericAccuracy > 1000 ? 'approximate' : 'ready');
    };

    const stopUpdates = () => {
      subscription?.remove();
      subscription = null;
    };

    const startUpdates = async (requestPermission: boolean) => {
      setStatus('checking');
      const permission = requestPermission
        ? await Location.requestForegroundPermissionsAsync()
        : await Location.getForegroundPermissionsAsync();
      if (!focused) return;
      if (permission.status !== 'granted') {
        permissionGranted = false;
        setLocation(null);
        setAccuracy(null);
        setStatus('denied');
        return;
      }
      permissionGranted = true;
      if (!await Location.hasServicesEnabledAsync()) {
        setLocation(null);
        setAccuracy(null);
        setStatus('disabled');
        return;
      }
      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (!focused || appState !== 'active') return;
      applyPosition(current);
      stopUpdates();
      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 15, timeInterval: 10_000 },
        (next) => { if (focused && appState === 'active') applyPosition(next); },
      );
      if (!focused || appState !== 'active') stopUpdates();
    };

    void startUpdates(true).catch(() => {
      if (focused) {
        setLocation(null);
        setAccuracy(null);
        setStatus('unavailable');
      }
    });

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      const wasActive = appState === 'active';
      appState = nextState;
      if (nextState !== 'active') {
        stopUpdates();
      } else if (!wasActive && permissionGranted) {
        void startUpdates(false).catch(() => {
          if (focused) setStatus('unavailable');
        });
      }
    });

    return () => {
      focused = false;
      stopUpdates();
      appStateSubscription.remove();
    };
  }, [enabled]));

  return { location, accuracy, status };
}
