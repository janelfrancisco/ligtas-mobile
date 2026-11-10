export type DeviceLocation = { latitude: number; longitude: number };
export type DeviceLocationStatus = 'checking' | 'ready' | 'approximate' | 'denied' | 'disabled' | 'unavailable';

export function locationStatusMessage(status: DeviceLocationStatus, accuracy: number | null) {
  if (status === 'denied') return 'Location permission is off. Allow location access in device settings to show your position.';
  if (status === 'disabled') return 'Phone location services are turned off.';
  if (status === 'unavailable') return 'Current phone location is unavailable. Check GPS and try again.';
  if (status === 'approximate') return `Phone location is approximate (about ±${Math.round(accuracy ?? 0)} m).`;
  if (status === 'ready') return 'Using your current phone location.';
  return 'Checking phone location…';
}
