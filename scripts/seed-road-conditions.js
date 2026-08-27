const { initializeApp } = require('firebase/app');
const { getFirestore, serverTimestamp, setDoc, doc } = require('firebase/firestore');

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyC8WxjVYOLxs2qvSVsGDuKydjdXcvmFUNA',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'ligtas-d7a4c.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'ligtas-d7a4c',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'ligtas-d7a4c.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '778494737546',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:778494737546:web:7f818c3b97617a48d60173',
};

const db = getFirestore(initializeApp(firebaseConfig));

function point(latitude, longitude) {
  return { latitude, longitude };
}

const roads = [
  {
    id: 'sample_passable_macarthur_wawa',
    roadName: 'MacArthur Highway - Wawa',
    status: 'PASSABLE',
    floodingLevel: 'None',
    description: 'Main road is clear and passable near Wawa town proper.',
    path: [
      point(14.8104, 120.9078),
      point(14.8123, 120.9071),
      point(14.8145, 120.9064),
      point(14.8168, 120.9057),
      point(14.8192, 120.9051),
    ],
  },
  {
    id: 'sample_passable_bantayan',
    roadName: 'Bantayan Street',
    status: 'PASSABLE',
    floodingLevel: 'None',
    description: 'No flooding reported along Bantayan Street.',
    path: [
      point(14.8081, 120.8972),
      point(14.8099, 120.9005),
      point(14.8117, 120.9038),
      point(14.8134, 120.9071),
      point(14.8151, 120.9103),
    ],
  },
  {
    id: 'sample_passable_borol_1st',
    roadName: 'Borol 1st Access Road',
    status: 'PASSABLE',
    floodingLevel: 'Gutter Level',
    description: 'Light gutter-level water but vehicles can pass.',
    path: [
      point(14.8193, 120.8966),
      point(14.821, 120.8979),
      point(14.8227, 120.8992),
      point(14.8244, 120.9007),
      point(14.8262, 120.9021),
    ],
  },
  {
    id: 'sample_limited_plaridel_bypass',
    roadName: 'Plaridel Bypass Road',
    status: 'LIMITED',
    floodingLevel: 'Gutter Deep',
    description: 'One lane passable due to shallow flooding.',
    path: [
      point(14.8377, 120.8928),
      point(14.8357, 120.8973),
      point(14.8335, 120.9022),
      point(14.8314, 120.9074),
      point(14.8295, 120.9128),
    ],
  },
  {
    id: 'sample_limited_pandi_balagtas',
    roadName: 'Pandi-Balagtas Provincial Road',
    status: 'LIMITED',
    floodingLevel: 'Knee Level',
    description: 'Small vehicles should avoid; larger vehicles pass slowly.',
    path: [
      point(14.8235, 120.8991),
      point(14.8259, 120.9019),
      point(14.8282, 120.9048),
      point(14.8306, 120.9077),
      point(14.8331, 120.9108),
    ],
  },
  {
    id: 'sample_limited_town_proper',
    roadName: 'Town Proper Streets',
    status: 'LIMITED',
    floodingLevel: 'Gutter Deep',
    description: 'Several town proper streets have slow-moving traffic.',
    path: [
      point(14.8167, 120.9025),
      point(14.8173, 120.9033),
      point(14.818, 120.9042),
      point(14.8188, 120.9052),
      point(14.8196, 120.9063),
    ],
  },
  {
    id: 'sample_not_passable_nlex_spur',
    roadName: 'NLEX Tabang Spur Road',
    status: 'NOT PASSABLE',
    floodingLevel: 'Above Knee Level',
    description: 'Floodwater reported above safe vehicle level.',
    path: [
      point(14.8461, 120.8862),
      point(14.8442, 120.8882),
      point(14.8424, 120.8904),
      point(14.8407, 120.8927),
      point(14.8391, 120.8952),
    ],
  },
  {
    id: 'sample_not_passable_santol_access',
    roadName: 'Santol Access Road',
    status: 'NOT PASSABLE',
    floodingLevel: 'Knee Level',
    description: 'Road is blocked by floodwater near Santol.',
    path: [
      point(14.8049, 120.9135),
      point(14.8068, 120.9147),
      point(14.8089, 120.9162),
      point(14.811, 120.9178),
      point(14.8131, 120.9194),
    ],
  },
  {
    id: 'sample_not_passable_san_juan',
    roadName: 'San Juan Riverside Road',
    status: 'NOT PASSABLE',
    floodingLevel: 'Knee Level',
    description: 'Floodwater has covered a riverside section.',
    path: [
      point(14.7977, 120.9023),
      point(14.7992, 120.9045),
      point(14.8008, 120.9068),
      point(14.8026, 120.909),
      point(14.8046, 120.9111),
    ],
  },
];

async function main() {
  await Promise.all(roads.map((road) => setDoc(doc(db, 'roadConditions', road.id), {
    ...road,
    name: road.roadName,
    location: road.roadName,
    roadStatus: road.status,
    reason: road.description,
    source: 'sample_seed',
    verification: 'Verified',
    reportStatus: 'Verified',
    updatedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  })));

  console.log(`Seeded ${roads.length} sample road condition records.`);
}

main().catch((error) => {
  console.error('Failed to seed road conditions:', error);
  process.exit(1);
});
