import { useSegments } from 'expo-router';
import { useEmergencyMode } from '@/contexts/EmergencyModeContext';

/** Visible tab bars own the bottom inset; shared resident pages hide that bar in Emergency View. */
export function useScreenBottomSafeArea() {
  const [group] = useSegments();
  const { viewActive } = useEmergencyMode();
  if (group === '(tabs)') return viewActive;
  return group !== 'official' && group !== 'emergency';
}
