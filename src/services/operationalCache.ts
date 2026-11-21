import { centerAvailabilityRank } from '@/services/evacuationCenterMetrics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { watchEvacuationCenters } from '@/services/mapData';
import { watchEmergencyContacts } from '@/services/emergency';
import type { EvacuationCenter } from '@/components/map/EvacuationCenterCard';
import type { EmergencyContact } from '@/services/emergency';

// Public operational catalogs, separate from map rendering and private account caches.
function cachedSubscription<T>(key: string, watch: (next: (items: T[]) => void, error: () => void) => () => void,
  onChange: (items: T[]) => void, onError: () => void) {
  let live = false;
  let active = true;
  void AsyncStorage.getItem(key).then((value) => {
    if (active && !live && value) onChange(JSON.parse(value));
  }).catch(() => undefined);
  const stop = watch((items) => {
    live = true;
    if (!active) return;
    onChange(items);
    void AsyncStorage.setItem(key, JSON.stringify(items)).catch(() => undefined);
  }, onError);
  return () => { active = false; stop(); };
}
const attendanceListeners = new Set<{ next: (items: EvacuationCenter[]) => void; error: () => void }>();
let attendanceStop: (() => void) | null = null;
let attendanceCenters: EvacuationCenter[] | null = null;
export function watchAttendanceCenters(onChange: (items: EvacuationCenter[]) => void, onError: () => void) {
  const listener = { next: onChange, error: onError };
  attendanceListeners.add(listener);
  if (attendanceCenters) onChange(attendanceCenters);
  if (!attendanceStop) {
    attendanceStop = cachedSubscription('ligtas:attendance-centers', watchEvacuationCenters, items => {
      attendanceCenters = [...items].sort((left, right) => centerAvailabilityRank(left) - centerAvailabilityRank(right));
      attendanceListeners.forEach(item => item.next(attendanceCenters!));
    }, () => attendanceListeners.forEach(item => item.error()));
  }
  return () => {
    attendanceListeners.delete(listener);
    if (!attendanceListeners.size) { attendanceStop?.(); attendanceStop = null; }
  };
}
export function watchSavedContacts(onChange: (items: EmergencyContact[]) => void, onError: () => void) {
  return cachedSubscription('ligtas:emergency-contacts', watchEmergencyContacts, onChange, onError);
}
