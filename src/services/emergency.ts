import { collection, onSnapshot, query, where, type Unsubscribe } from 'firebase/firestore';

import { resolveBalagtasCoordinate } from '@/services/balagtasLocations';
import { watchExpiry } from '@/services/alerts';
import { alertTimestampMillis, isPublished } from '@/services/validation';
import { db } from '@/services/firebase';
import { timestampText } from '@/services/firestoreMappers';
import { canNavigateEvacuationAlert } from '@/services/alertNavigation';

export type EmergencyContact = {
  id: string;
  name: string;
  number: string;
  type: string;
  priority: number;
  isActive: boolean;
  barangayId?: string | null;
};

export type EmergencyAlert = {
  id: string;
  title: string;
  description: string;
  source: string;
  timestamp: string;
  locationQuery: string;
  canNavigate: boolean;
  latitude?: number;
  longitude?: number;
};

function activeContact(id: string, data: any): EmergencyContact {
  return {
    id,
    name: String(data.name ?? 'Emergency Contact'),
    number: String(data.number ?? data.phone ?? ''),
    type: String(data.type ?? 'Emergency'),
    priority: Number(data.priority ?? 99),
    isActive: data.isActive !== false,
    barangayId: typeof data.barangayId === 'string' ? data.barangayId : null,
  };
}

function isEmergencyAlert(data: any) {
  if (!isPublished(data)) return false;

  const severity = String(data.severityLevel ?? data.severity ?? data.priority ?? '').toLowerCase();
  const type = String(data.alertType ?? data.type ?? data.category ?? '').toLowerCase();
  const text = `${severity} ${type} ${data.title ?? ''} ${data.message ?? ''}`.toLowerCase();

  return (
    severity.includes('critical') ||
    severity.includes('high') ||
    severity.includes('severe') ||
    type.includes('evac') ||
    type.includes('emergency') ||
    text.includes('evacuation') ||
    text.includes('active flood') ||
    text.includes('flood warning')
  );
}

function emergencyAlertFromDoc(id: string, data: any): EmergencyAlert {
  const mapPoint = resolveBalagtasCoordinate(
    data.title,
    data.location,
    data.address,
    data.barangay,
    data.barangayName,
  );
  const latitude = Number(data.latitude ?? data.locationPoint?.latitude ?? data.coordinates?.latitude ?? mapPoint?.latitude);
  const longitude = Number(data.longitude ?? data.locationPoint?.longitude ?? data.coordinates?.longitude ?? mapPoint?.longitude);
  const locationQuery = String(data.location ?? data.address ?? data.title ?? 'Balagtas, Bulacan');

  return {
    id,
    title: String(data.title ?? data.alertType ?? 'Emergency alert'),
    description: String(data.message ?? data.description ?? 'No details provided.'),
    source: String(data.source ?? (String(data.createdBy ?? '').includes('lgu') ? 'LGU' : 'MDRRMO')),
    timestamp: timestampText(data.publishedAt ?? data.createdAt ?? data.updatedAt, 'Recently'),
    locationQuery,
    canNavigate: canNavigateEvacuationAlert(data),
    latitude: Number.isFinite(latitude) ? latitude : undefined,
    longitude: Number.isFinite(longitude) ? longitude : undefined,
  };
}

export function watchEmergencyContacts(
  onChange: (contacts: EmergencyContact[]) => void,
  onError?: () => void,
): Unsubscribe {
  const contactsQuery = collection(db, 'emergencyContacts');
  return onSnapshot(
    contactsQuery,
    (snapshot) => onChange(snapshot.docs.map((item) => activeContact(item.id, item.data()))
      .filter((item) => item.isActive && /^\+?[\d\s()-]{3,25}$/.test(item.number))
      .sort((a, b) => a.priority - b.priority)),
    (error) => {
      console.error('Emergency contacts sync failed:', error);
      onError?.();
    },
  );
}

export function watchEmergencyAlerts(
  onChange: (alerts: EmergencyAlert[]) => void,
  onError?: () => void,
): Unsubscribe {
  const alertsQuery = query(collection(db, 'alerts'), where('status', 'in', ['active', 'published', 'monitoring', 'Active', 'Published', 'Monitoring']));
  let records:{id:string;data:any}[]=[];
  const expiry=watchExpiry(()=>{const active=records.filter(item=>isEmergencyAlert(item.data));onChange(active.map(item=>emergencyAlertFromDoc(item.id,item.data)));const times=active.filter(item=>item.data.validityMode!=='manual').map(item=>alertTimestampMillis(item.data.expiresAt)).filter((time):time is number=>time!==null&&time>Date.now());return times.length?Math.min(...times):null;});
  const stop=onSnapshot(
    alertsQuery,
    snapshot=>{records=snapshot.docs.map(item=>({id:item.id,data:item.data()}));expiry.refresh();},
    (error) => {
      console.error('Emergency alerts sync failed:', error);
      onError?.();
    },
  );
  return ()=>{expiry.stop();stop();};
}
