import type { LatLng } from 'react-native-maps';

export const BALAGTAS_REGION = {
  latitude: 14.8187,
  longitude: 120.9054,
  latitudeDelta: 0.026,
  longitudeDelta: 0.026,
};

export const BALAGTAS_LIMITS = {
  minLat: 14.795,
  maxLat: 14.85,
  minLng: 120.885,
  maxLng: 120.93,
  maxDelta: 0.034,
  minDelta: 0.008,
};

type KnownPlace = {
  aliases: string[];
  coordinate: LatLng;
};

type KnownRoadPath = {
  id: string;
  name: string;
  aliases: string[];
  coordinates: LatLng[];
};

const knownPlaces: KnownPlace[] = [
  { aliases: ['borol 1st', 'borol first', 'balagtas station', 'railway station'], coordinate: { latitude: 14.8238, longitude: 120.8994 } },
  { aliases: ['borol 2nd', 'borol second'], coordinate: { latitude: 14.8285, longitude: 120.9167 } },
  { aliases: ['dalig'], coordinate: { latitude: 14.8395, longitude: 120.9034 } },
  { aliases: ['longos'], coordinate: { latitude: 14.812, longitude: 120.8958 } },
  { aliases: ['panginay'], coordinate: { latitude: 14.8085, longitude: 120.9047 } },
  { aliases: ['pulong gubat'], coordinate: { latitude: 14.838, longitude: 120.8927 } },
  { aliases: ['san juan'], coordinate: { latitude: 14.8012, longitude: 120.9078 } },
  { aliases: ['santol'], coordinate: { latitude: 14.8098, longitude: 120.9168 } },
  { aliases: ['wawa', 'poblacion', 'town proper', 'municipal hall', 'balagtas municipal hall'], coordinate: { latitude: 14.8181, longitude: 120.9047 } },
  { aliases: ['saint lawrence', 'st lawrence', 'parish church', 'saint lawrence deacon'], coordinate: { latitude: 14.8185, longitude: 120.9059 } },
  { aliases: ['clock tower', 'balagtas clock tower'], coordinate: { latitude: 14.8182, longitude: 120.9049 } },
  { aliases: ['francisco balagtas monument', 'balagtas monument'], coordinate: { latitude: 14.818, longitude: 120.9046 } },
  { aliases: ['balagtas river', 'river'], coordinate: { latitude: 14.8125, longitude: 120.9029 } },
  { aliases: ['balagtas interchange', 'nlex interchange', 'nlex'], coordinate: { latitude: 14.8415, longitude: 120.8912 } },
  { aliases: ['macarthur highway', 'macarthur', 'n1'], coordinate: { latitude: 14.8188, longitude: 120.9054 } },
  { aliases: ['nlex tabang spur road', 'tabang spur'], coordinate: { latitude: 14.8406, longitude: 120.8898 } },
  { aliases: ['plaridel bypass', 'plaridel bypass road', 'n247'], coordinate: { latitude: 14.8288, longitude: 120.9146 } },
  { aliases: ['pandi balagtas provincial road', 'pandi-balagtas', 'pandi road'], coordinate: { latitude: 14.8298, longitude: 120.9063 } },
  { aliases: ['bantayan street', 'bantayan'], coordinate: { latitude: 14.8162, longitude: 120.9084 } },
  { aliases: ['a santos', 'a. santos street'], coordinate: { latitude: 14.8173, longitude: 120.9034 } },
  { aliases: ['b enriquez', 'b. enriquez street'], coordinate: { latitude: 14.8191, longitude: 120.9038 } },
  { aliases: ['e eusebio', 'e. eusebio street'], coordinate: { latitude: 14.8168, longitude: 120.9057 } },
  { aliases: ['f baltazar', 'f. baltazar street'], coordinate: { latitude: 14.8195, longitude: 120.9066 } },
  { aliases: ['g atienza', 'g. atienza street'], coordinate: { latitude: 14.8203, longitude: 120.9052 } },
  { aliases: ['j p rizal', 'j. p. rizal street', 'jp rizal', 'rizal street'], coordinate: { latitude: 14.8183, longitude: 120.9048 } },
  { aliases: ['m de jesus', 'm. de jesus street'], coordinate: { latitude: 14.8174, longitude: 120.9029 } },
  { aliases: ['p castro', 'p. castro street'], coordinate: { latitude: 14.819, longitude: 120.9026 } },
  { aliases: ['p galvez', 'p. galvez street'], coordinate: { latitude: 14.8178, longitude: 120.9023 } },
];

const knownRoadPaths: KnownRoadPath[] = [
  {
    id: 'macarthur-highway',
    name: 'MacArthur Highway',
    aliases: ['macarthur highway', 'macarthur', 'n1'],
    coordinates: [
      { latitude: 14.7983, longitude: 120.9033 },
      { latitude: 14.8074, longitude: 120.9041 },
      { latitude: 14.8188, longitude: 120.9054 },
      { latitude: 14.8313, longitude: 120.9067 },
      { latitude: 14.846, longitude: 120.9085 },
    ],
  },
  {
    id: 'nlex-tabang-spur-road',
    name: 'NLEX Tabang Spur Road',
    aliases: ['nlex tabang spur road', 'tabang spur', 'nlex'],
    coordinates: [
      { latitude: 14.8465, longitude: 120.8858 },
      { latitude: 14.8415, longitude: 120.8912 },
      { latitude: 14.8368, longitude: 120.8973 },
      { latitude: 14.8327, longitude: 120.9028 },
    ],
  },
  {
    id: 'plaridel-bypass-road',
    name: 'Plaridel Bypass Road',
    aliases: ['plaridel bypass', 'plaridel bypass road', 'n247'],
    coordinates: [
      { latitude: 14.839, longitude: 120.8935 },
      { latitude: 14.8347, longitude: 120.9006 },
      { latitude: 14.8288, longitude: 120.9146 },
      { latitude: 14.823, longitude: 120.927 },
    ],
  },
  {
    id: 'pandi-balagtas-provincial-road',
    name: 'Pandi-Balagtas Provincial Road',
    aliases: ['pandi balagtas provincial road', 'pandi-balagtas', 'pandi road'],
    coordinates: [
      { latitude: 14.8238, longitude: 120.8994 },
      { latitude: 14.8298, longitude: 120.9063 },
      { latitude: 14.8354, longitude: 120.9152 },
    ],
  },
  {
    id: 'bantayan-street',
    name: 'Bantayan Street',
    aliases: ['bantayan street', 'bantayan'],
    coordinates: [
      { latitude: 14.8129, longitude: 120.9051 },
      { latitude: 14.8162, longitude: 120.9084 },
      { latitude: 14.8198, longitude: 120.9125 },
    ],
  },
  {
    id: 'town-proper-streets',
    name: 'Town Proper Streets',
    aliases: ['a santos', 'a. santos street', 'b enriquez', 'b. enriquez street', 'e eusebio', 'e. eusebio street', 'f baltazar', 'f. baltazar street', 'g atienza', 'g. atienza street', 'j p rizal', 'j. p. rizal street', 'jp rizal', 'rizal street', 'm de jesus', 'm. de jesus street', 'p castro', 'p. castro street', 'p galvez', 'p. galvez street'],
    coordinates: [
      { latitude: 14.8168, longitude: 120.9024 },
      { latitude: 14.8176, longitude: 120.9038 },
      { latitude: 14.8183, longitude: 120.9048 },
      { latitude: 14.8191, longitude: 120.9061 },
      { latitude: 14.8203, longitude: 120.9072 },
    ],
  },
];

function coordinateDistance(first: LatLng, second: LatLng) {
  const latitudeDistance = first.latitude - second.latitude;
  const longitudeDistance = first.longitude - second.longitude;
  return Math.sqrt(latitudeDistance * latitudeDistance + longitudeDistance * longitudeDistance);
}

function roadAliasMatch(values: Array<string | undefined | null>) {
  const haystack = values.filter(Boolean).join(' ').toLowerCase();
  if (!haystack.trim()) return null;
  return knownRoadPaths.find((road) => road.aliases.some((alias) => haystack.includes(alias))) ?? null;
}

export function clampToBalagtas(coordinate: LatLng): LatLng {
  return {
    latitude: Math.min(Math.max(coordinate.latitude, BALAGTAS_LIMITS.minLat), BALAGTAS_LIMITS.maxLat),
    longitude: Math.min(Math.max(coordinate.longitude, BALAGTAS_LIMITS.minLng), BALAGTAS_LIMITS.maxLng),
  };
}

export function resolveBalagtasCoordinate(...values: Array<string | undefined | null>): LatLng | null {
  const haystack = values.filter(Boolean).join(' ').toLowerCase();
  if (!haystack.trim()) return null;

  const match = knownPlaces.find((place) => place.aliases.some((alias) => haystack.includes(alias)));
  return match ? clampToBalagtas(match.coordinate) : null;
}

export function resolveBalagtasRoadPath(...values: Array<string | undefined | null>): LatLng[] | null {
  const match = roadAliasMatch(values);
  return match ? match.coordinates.map(clampToBalagtas) : null;
}

export function matchBalagtasRoad(options: { latitude?: number; longitude?: number; location?: string; description?: string }) {
  const textMatch = roadAliasMatch([options.location, options.description]);
  if (textMatch) {
    return {
      id: textMatch.id,
      name: textMatch.name,
      path: textMatch.coordinates.map(clampToBalagtas),
      matchSource: 'location_text' as const,
    };
  }

  if (typeof options.latitude !== 'number' || typeof options.longitude !== 'number') return null;

  const reportPoint = clampToBalagtas({ latitude: options.latitude, longitude: options.longitude });
  const nearest = knownRoadPaths
    .map((road) => ({
      road,
      distance: Math.min(...road.coordinates.map((point) => coordinateDistance(reportPoint, point))),
    }))
    .sort((first, second) => first.distance - second.distance)[0];

  if (!nearest) return null;

  return {
    id: nearest.road.id,
    name: nearest.road.name,
    path: nearest.road.coordinates.map(clampToBalagtas),
    matchSource: 'nearest_gps' as const,
  };
}
