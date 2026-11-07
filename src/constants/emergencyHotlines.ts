import type { EmergencyContact } from '@/services/emergency';

// Bundled emergency contacts keep essential call numbers available before a
// Firestore connection is established. Online records from Firestore replace
// this list when they are available.
export const OFFLINE_EMERGENCY_HOTLINES: EmergencyContact[] = [
  { id: 'offline-mdrmmo-1', name: 'Balagtas Rescue (MDRRMO) 1', number: '0917 127 5818', type: 'Rescue', priority: 1, isActive: true, barangayId: null },
  { id: 'offline-mdrmmo-2', name: 'Balagtas Rescue (MDRRMO) 2', number: '0917 794 0771', type: 'Rescue', priority: 2, isActive: true, barangayId: null },
  { id: 'offline-mdrmmo-3', name: 'Balagtas Rescue (MDRRMO) 3', number: '0938 959 5273', type: 'Rescue', priority: 3, isActive: true, barangayId: null },
  { id: 'offline-mdrmmo-4', name: 'Balagtas Rescue (MDRRMO) 4', number: '0906 237 2616', type: 'Rescue', priority: 4, isActive: true, barangayId: null },
  { id: 'offline-mdrmmo-office', name: 'Balagtas MDRRMO Office', number: '(044) 919-8300', type: 'Emergency', priority: 5, isActive: true, barangayId: null },
  { id: 'offline-health-office', name: 'Balagtas Municipal Health Office', number: '(0961) 509-6828', type: 'Medical', priority: 6, isActive: true, barangayId: null },
  { id: 'offline-dswd', name: 'DSWD Balagtas', number: '(044) 769-0675', type: 'Support', priority: 7, isActive: true, barangayId: null },
  { id: 'offline-pnp', name: 'PNP Balagtas', number: '(044) 769-9829', type: 'Police', priority: 8, isActive: true, barangayId: null },
];
