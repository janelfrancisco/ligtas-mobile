import type { LatLng } from "react-native-maps";

export const BALAGTAS_REGION = {
  latitude: 14.8187,
  longitude: 120.9054,
  latitudeDelta: 0.1,
  longitudeDelta: 0.08,
};

export const BALAGTAS_LIMITS = {
  minLat: 14.795,
  maxLat: 14.85,
  minLng: 120.885,
  maxLng: 120.93,
  maxDelta: 0.12,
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
  {
    aliases: [
      "borol 1st",
      "borol first",
      "balagtas station",
      "railway station",
    ],
    coordinate: { latitude: 14.8238, longitude: 120.8994 },
  },
  {
    aliases: ["borol 2nd", "borol second"],
    coordinate: { latitude: 14.8285, longitude: 120.9167 },
  },
  {
    aliases: ["dalig"],
    coordinate: { latitude: 14.8395, longitude: 120.9034 },
  },
  {
    aliases: ["longos"],
    coordinate: { latitude: 14.812, longitude: 120.8958 },
  },
  {
    aliases: ["panginay"],
    coordinate: { latitude: 14.8085, longitude: 120.9047 },
  },
  {
    aliases: ["pulong gubat"],
    coordinate: { latitude: 14.838, longitude: 120.8927 },
  },
  {
    aliases: ["san juan"],
    coordinate: { latitude: 14.8012, longitude: 120.9078 },
  },
  {
    aliases: ["santol"],
    coordinate: { latitude: 14.8098, longitude: 120.9168 },
  },
  {
    aliases: [
      "wawa",
      "poblacion",
      "town proper",
      "municipal hall",
      "balagtas municipal hall",
    ],
    coordinate: { latitude: 14.8181, longitude: 120.9047 },
  },
  {
    aliases: [
      "saint lawrence",
      "st lawrence",
      "parish church",
      "saint lawrence deacon",
    ],
    coordinate: { latitude: 14.8185, longitude: 120.9059 },
  },
  {
    aliases: ["clock tower", "balagtas clock tower"],
    coordinate: { latitude: 14.8182, longitude: 120.9049 },
  },
  {
    aliases: ["francisco balagtas monument", "balagtas monument"],
    coordinate: { latitude: 14.818, longitude: 120.9046 },
  },
  {
    aliases: ["balagtas river", "river"],
    coordinate: { latitude: 14.8125, longitude: 120.9029 },
  },
  {
    aliases: ["balagtas interchange", "nlex interchange", "nlex"],
    coordinate: { latitude: 14.8415, longitude: 120.8912 },
  },
  {
    aliases: ["macarthur highway", "macarthur", "n1"],
    coordinate: { latitude: 14.8188, longitude: 120.9054 },
  },
  {
    aliases: ["nlex tabang spur road", "tabang spur"],
    coordinate: { latitude: 14.8406, longitude: 120.8898 },
  },
  {
    aliases: ["plaridel bypass", "plaridel bypass road", "n247"],
    coordinate: { latitude: 14.8288, longitude: 120.9146 },
  },
  {
    aliases: ["pandi balagtas provincial road", "pandi-balagtas", "pandi road"],
    coordinate: { latitude: 14.8298, longitude: 120.9063 },
  },
  {
    aliases: ["bantayan street", "bantayan"],
    coordinate: { latitude: 14.8162, longitude: 120.9084 },
  },
  {
    aliases: ["a santos", "a. santos street"],
    coordinate: { latitude: 14.8173, longitude: 120.9034 },
  },
  {
    aliases: ["b enriquez", "b. enriquez street"],
    coordinate: { latitude: 14.8191, longitude: 120.9038 },
  },
  {
    aliases: ["e eusebio", "e. eusebio street"],
    coordinate: { latitude: 14.8168, longitude: 120.9057 },
  },
  {
    aliases: ["f baltazar", "f. baltazar street"],
    coordinate: { latitude: 14.8195, longitude: 120.9066 },
  },
  {
    aliases: ["g atienza", "g. atienza street"],
    coordinate: { latitude: 14.8203, longitude: 120.9052 },
  },
  {
    aliases: ["j p rizal", "j. p. rizal street", "jp rizal", "rizal street"],
    coordinate: { latitude: 14.8183, longitude: 120.9048 },
  },
  {
    aliases: ["m de jesus", "m. de jesus street"],
    coordinate: { latitude: 14.8174, longitude: 120.9029 },
  },
  {
    aliases: ["p castro", "p. castro street"],
    coordinate: { latitude: 14.819, longitude: 120.9026 },
  },
  {
    aliases: ["p galvez", "p. galvez street"],
    coordinate: { latitude: 14.8178, longitude: 120.9023 },
  },
];

// ⚠️ NOTE (Aug 28, 2026): Ito na ang FINAL, kumpletong bersyon.
// - MacArthur Highway, NLEX Tabang Spur Road, at Plaridel Bypass Road ay
//   ginawa gamit ang dense-interpolation (~350m kada waypoint) + maiikling
//   OSRM route calls per segment, may sanity check, para maiwasan ang mga
//   dating problema (malayong detour, "doon-at-balik" na artifact).
// - Pandi-Balagtas Provincial Road, Bantayan Street, Town Proper Streets ay
//   galing sa unang OSRM run at na-verify nang maayos, kaya hindi na binago.
const knownRoadPaths: KnownRoadPath[] = [
  {
    id: "macarthur-highway",
    name: "MacArthur Highway",
    aliases: ["macarthur highway", "macarthur", "n1"],
    coordinates: [
      { latitude: 14.801396, longitude: 120.910509 },
      { latitude: 14.801566, longitude: 120.910442 },
      { latitude: 14.801733, longitude: 120.910405 },
      { latitude: 14.801895, longitude: 120.910384 },
      { latitude: 14.804366666666667, longitude: 120.90383333333334 },
      { latitude: 14.808559, longitude: 120.903066 },
      { latitude: 14.808554, longitude: 120.903007 },
      { latitude: 14.808569, longitude: 120.902964 },
      { latitude: 14.808609, longitude: 120.902875 },
      { latitude: 14.808627, longitude: 120.90283 },
      { latitude: 14.808642, longitude: 120.902578 },
      { latitude: 14.80892, longitude: 120.902588 },
      { latitude: 14.808905, longitude: 120.902699 },
      { latitude: 14.808902, longitude: 120.90295 },
      { latitude: 14.808928, longitude: 120.903087 },
      { latitude: 14.808993, longitude: 120.903233 },
      { latitude: 14.809142, longitude: 120.903372 },
      { latitude: 14.810109, longitude: 120.904111 },
      { latitude: 14.810226, longitude: 120.904226 },
      { latitude: 14.810331, longitude: 120.904354 },
      { latitude: 14.810353, longitude: 120.904381 },
      { latitude: 14.810431, longitude: 120.904543 },
      { latitude: 14.81048, longitude: 120.904694 },
      { latitude: 14.810604, longitude: 120.905433 },
      { latitude: 14.810683, longitude: 120.906048 },
      { latitude: 14.810795, longitude: 120.906029 },
      { latitude: 14.81108, longitude: 120.90598 },
      { latitude: 14.811152, longitude: 120.905957 },
      { latitude: 14.811224, longitude: 120.905899 },
      { latitude: 14.811301, longitude: 120.90586 },
      { latitude: 14.811376, longitude: 120.905842 },
      { latitude: 14.811435, longitude: 120.90585 },
      { latitude: 14.811516, longitude: 120.905863 },
      { latitude: 14.811635, longitude: 120.905901 },
      { latitude: 14.812105, longitude: 120.906033 },
      { latitude: 14.81219, longitude: 120.905793 },
      { latitude: 14.812462, longitude: 120.905027 },
      { latitude: 14.815949999999999, longitude: 120.905075 },
      { latitude: 14.815382, longitude: 120.905287 },
      { latitude: 14.815488, longitude: 120.905559 },
      { latitude: 14.815516, longitude: 120.905646 },
      { latitude: 14.815567, longitude: 120.905747 },
      { latitude: 14.815675, longitude: 120.905884 },
      { latitude: 14.815755, longitude: 120.905971 },
      { latitude: 14.815943, longitude: 120.90613 },
      { latitude: 14.817172, longitude: 120.907146 },
      { latitude: 14.817346, longitude: 120.907271 },
      { latitude: 14.817446, longitude: 120.907306 },
      { latitude: 14.817497, longitude: 120.907204 },
      { latitude: 14.817578, longitude: 120.907104 },
      { latitude: 14.817695, longitude: 120.906832 },
      { latitude: 14.817775, longitude: 120.906668 },
      { latitude: 14.817788, longitude: 120.906642 },
      { latitude: 14.817844, longitude: 120.906531 },
      { latitude: 14.817924, longitude: 120.906428 },
      { latitude: 14.81796, longitude: 120.906382 },
      { latitude: 14.818182, longitude: 120.906122 },
      { latitude: 14.8184, longitude: 120.905871 },
      { latitude: 14.818614, longitude: 120.905656 },
      { latitude: 14.818743, longitude: 120.905514 },
      { latitude: 14.818846, longitude: 120.905402 },
      { latitude: 14.818938, longitude: 120.9053 },
      { latitude: 14.818894, longitude: 120.90526 },
      { latitude: 14.81878, longitude: 120.905379 },
      { latitude: 14.821925, longitude: 120.905725 },
      { latitude: 14.82233, longitude: 120.906495 },
      { latitude: 14.823484, longitude: 120.906111 },
      { latitude: 14.824089, longitude: 120.905885 },
      { latitude: 14.824351, longitude: 120.905785 },
      { latitude: 14.824449, longitude: 120.905747 },
      { latitude: 14.825155, longitude: 120.905492 },
      { latitude: 14.825188, longitude: 120.90565 },
      { latitude: 14.825183, longitude: 120.905698 },
      { latitude: 14.825144, longitude: 120.905751 },
      { latitude: 14.825106, longitude: 120.905798 },
      { latitude: 14.824959, longitude: 120.905963 },
      { latitude: 14.825627, longitude: 120.9053 },
      { latitude: 14.825906, longitude: 120.905236 },
      { latitude: 14.826004, longitude: 120.905205 },
      { latitude: 14.826084, longitude: 120.90519 },
      { latitude: 14.826244, longitude: 120.905159 },
      { latitude: 14.826284, longitude: 120.905155 },
      { latitude: 14.82678, longitude: 120.905123 },
      { latitude: 14.827101, longitude: 120.905112 },
      { latitude: 14.827346, longitude: 120.90512 },
      { latitude: 14.827827, longitude: 120.905173 },
      { latitude: 14.82789, longitude: 120.905415 },
      { latitude: 14.827947, longitude: 120.905583 },
      { latitude: 14.828006, longitude: 120.905726 },
      { latitude: 14.82806, longitude: 120.905946 },
      { latitude: 14.828112, longitude: 120.906242 },
      { latitude: 14.82814, longitude: 120.906382 },
      { latitude: 14.8313, longitude: 120.9067 },
      { latitude: 14.834240000000001, longitude: 120.90706 },
      { latitude: 14.836016, longitude: 120.906808 },
      { latitude: 14.837136, longitude: 120.906731 },
      { latitude: 14.838031, longitude: 120.90667 },
      { latitude: 14.839625, longitude: 120.906568 },
      { latitude: 14.83989, longitude: 120.906538 },
      { latitude: 14.84028, longitude: 120.906512 },
      { latitude: 14.840349, longitude: 120.906979 },
      { latitude: 14.840372, longitude: 120.90758 },
      { latitude: 14.840355, longitude: 120.9078 },
      { latitude: 14.84306, longitude: 120.90814 },
      { latitude: 14.843898, longitude: 120.906207 },
      { latitude: 14.843995, longitude: 120.906205 },
      { latitude: 14.844025, longitude: 120.906209 },
      { latitude: 14.844106, longitude: 120.906223 },
      { latitude: 14.844252, longitude: 120.906237 },
      { latitude: 14.844318, longitude: 120.906256 },
      { latitude: 14.844468, longitude: 120.906317 },
      { latitude: 14.844594, longitude: 120.906397 },
      { latitude: 14.844787, longitude: 120.906551 },
      { latitude: 14.844997, longitude: 120.906709 },
      { latitude: 14.845235, longitude: 120.906899 },
      { latitude: 14.845419, longitude: 120.907053 },
      { latitude: 14.845643, longitude: 120.907254 },
      { latitude: 14.845837, longitude: 120.907437 },
      { latitude: 14.846113, longitude: 120.907673 },
      { latitude: 14.846332, longitude: 120.907831 },
      { latitude: 14.846374, longitude: 120.907857 },
    ],
  },
  {
    id: "nlex-tabang-spur-road",
    name: "NLEX Tabang Spur Road",
    aliases: ["nlex tabang spur road", "tabang spur", "nlex"],
    coordinates: [
      { latitude: 14.846538, longitude: 120.886227 },
      { latitude: 14.846378, longitude: 120.886242 },
      { latitude: 14.846316, longitude: 120.886278 },
      { latitude: 14.846094, longitude: 120.886742 },
      { latitude: 14.846023, longitude: 120.886833 },
      { latitude: 14.845756, longitude: 120.887132 },
      { latitude: 14.845642, longitude: 120.887217 },
      { latitude: 14.84556, longitude: 120.887269 },
      { latitude: 14.845465, longitude: 120.887271 },
      { latitude: 14.845372, longitude: 120.887227 },
      { latitude: 14.845297, longitude: 120.887226 },
      { latitude: 14.845018, longitude: 120.887504 },
      { latitude: 14.84493, longitude: 120.887659 },
      { latitude: 14.844883, longitude: 120.887741 },
      { latitude: 14.844889, longitude: 120.888118 },
      { latitude: 14.844897, longitude: 120.888555 },
      { latitude: 14.843909, longitude: 120.888734 },
      { latitude: 14.843833, longitude: 120.888759 },
      { latitude: 14.843626, longitude: 120.888829 },
      { latitude: 14.843425, longitude: 120.888914 },
      { latitude: 14.843076, longitude: 120.889027 },
      { latitude: 14.843083, longitude: 120.889143 },
      { latitude: 14.843048, longitude: 120.889229 },
      { latitude: 14.843024, longitude: 120.889254 },
      { latitude: 14.842977, longitude: 120.889303 },
      { latitude: 14.842839, longitude: 120.889357 },
      { latitude: 14.842631, longitude: 120.889317 },
      { latitude: 14.842429, longitude: 120.889302 },
      { latitude: 14.842203, longitude: 120.889427 },
      { latitude: 14.842092, longitude: 120.889556 },
      { latitude: 14.841958, longitude: 120.88966 },
      { latitude: 14.84173, longitude: 120.889705 },
      { latitude: 14.841504, longitude: 120.889745 },
      { latitude: 14.841484, longitude: 120.889764 },
      { latitude: 14.841472, longitude: 120.889794 },
      { latitude: 14.841483, longitude: 120.890076 },
      { latitude: 14.841481, longitude: 120.890103 },
      { latitude: 14.841458, longitude: 120.890123 },
      { latitude: 14.841299, longitude: 120.890145 },
      { latitude: 14.841213, longitude: 120.890198 },
      { latitude: 14.841152, longitude: 120.890265 },
      { latitude: 14.840977, longitude: 120.890452 },
      { latitude: 14.840816, longitude: 120.890677 },
      { latitude: 14.840215, longitude: 120.891517 },
      { latitude: 14.840308, longitude: 120.891982 },
      { latitude: 14.840363, longitude: 120.892134 },
      { latitude: 14.840403, longitude: 120.892243 },
      { latitude: 14.840668, longitude: 120.892716 },
      { latitude: 14.840147, longitude: 120.892771 },
      { latitude: 14.840091, longitude: 120.892779 },
      { latitude: 14.840101, longitude: 120.892852 },
      { latitude: 14.840104, longitude: 120.892935 },
      { latitude: 14.840126, longitude: 120.893076 },
      { latitude: 14.840134, longitude: 120.893208 },
      { latitude: 14.840133, longitude: 120.89324 },
      { latitude: 14.838366666666667, longitude: 120.89526666666667 },
      { latitude: 14.8368, longitude: 120.8973 },
      { latitude: 14.835433333333334, longitude: 120.89913333333334 },
      { latitude: 14.834066666666667, longitude: 120.90096666666666 },
      { latitude: 14.8327, longitude: 120.9028 },
    ],
  },
  {
    id: "plaridel-bypass-road",
    name: "Plaridel Bypass Road",
    aliases: ["plaridel bypass", "plaridel bypass road", "n247"],
    coordinates: [
      { latitude: 14.839, longitude: 120.8935 },
      { latitude: 14.837566666666667, longitude: 120.89586666666666 },
      { latitude: 14.836133333333333, longitude: 120.89823333333334 },
      { latitude: 14.8347, longitude: 120.9006 },
      { latitude: 14.83352, longitude: 120.90339999999999 },
      { latitude: 14.83234, longitude: 120.9062 },
      { latitude: 14.831159999999999, longitude: 120.90899999999999 },
      { latitude: 14.829979999999999, longitude: 120.9118 },
      { latitude: 14.8288, longitude: 120.9146 },
      { latitude: 14.828813, longitude: 120.915147 },
      { latitude: 14.82851, longitude: 120.915205 },
      { latitude: 14.82747, longitude: 120.915295 },
      { latitude: 14.827437, longitude: 120.915307 },
      { latitude: 14.82741, longitude: 120.915337 },
      { latitude: 14.827395, longitude: 120.915394 },
      { latitude: 14.827397, longitude: 120.915467 },
      { latitude: 14.827384, longitude: 120.915508 },
      { latitude: 14.827353, longitude: 120.915533 },
      { latitude: 14.826792, longitude: 120.915656 },
      { latitude: 14.826741, longitude: 120.915698 },
      { latitude: 14.826683, longitude: 120.915788 },
      { latitude: 14.82656, longitude: 120.916014 },
      { latitude: 14.826306, longitude: 120.916508 },
      { latitude: 14.826301, longitude: 120.916526 },
      { latitude: 14.826303, longitude: 120.916543 },
      { latitude: 14.826312, longitude: 120.916561 },
      { latitude: 14.826355, longitude: 120.916603 },
      { latitude: 14.82648, longitude: 120.91956 },
      { latitude: 14.82532, longitude: 120.92204 },
      { latitude: 14.824160000000001, longitude: 120.92452 },
      { latitude: 14.823, longitude: 120.927 },
    ],
  },
  {
    id: "pandi-balagtas-provincial-road",
    name: "Pandi-Balagtas Provincial Road",
    aliases: ["pandi balagtas provincial road", "pandi-balagtas", "pandi road"],
    coordinates: [
      { latitude: 14.824067, longitude: 120.899663 },
      { latitude: 14.823886, longitude: 120.89986 },
      { latitude: 14.823805, longitude: 120.899943 },
      { latitude: 14.823697, longitude: 120.900066 },
      { latitude: 14.823658, longitude: 120.900106 },
      { latitude: 14.823503, longitude: 120.900292 },
      { latitude: 14.823348, longitude: 120.900453 },
      { latitude: 14.823275, longitude: 120.90053 },
      { latitude: 14.82317, longitude: 120.900639 },
      { latitude: 14.822962, longitude: 120.90084 },
      { latitude: 14.822701, longitude: 120.901134 },
      { latitude: 14.822534, longitude: 120.901306 },
      { latitude: 14.822306, longitude: 120.901547 },
      { latitude: 14.821979, longitude: 120.901918 },
      { latitude: 14.821972, longitude: 120.901927 },
      { latitude: 14.821902, longitude: 120.901997 },
      { latitude: 14.821705, longitude: 120.902209 },
      { latitude: 14.821639, longitude: 120.90228 },
      { latitude: 14.821531, longitude: 120.902384 },
      { latitude: 14.821498, longitude: 120.902421 },
      { latitude: 14.821414, longitude: 120.902514 },
      { latitude: 14.821402, longitude: 120.902527 },
      { latitude: 14.821325, longitude: 120.902611 },
      { latitude: 14.821246, longitude: 120.902699 },
      { latitude: 14.821188, longitude: 120.902765 },
      { latitude: 14.821116, longitude: 120.902849 },
      { latitude: 14.821072, longitude: 120.902896 },
      { latitude: 14.820879, longitude: 120.903102 },
      { latitude: 14.820811, longitude: 120.903176 },
      { latitude: 14.820769, longitude: 120.903226 },
      { latitude: 14.820707, longitude: 120.903297 },
      { latitude: 14.820665, longitude: 120.903343 },
      { latitude: 14.8206, longitude: 120.903416 },
      { latitude: 14.820579, longitude: 120.90344 },
      { latitude: 14.820352, longitude: 120.903714 },
      { latitude: 14.820402, longitude: 120.903739 },
      { latitude: 14.820517, longitude: 120.903724 },
      { latitude: 14.820742, longitude: 120.903683 },
      { latitude: 14.820824, longitude: 120.90369 },
      { latitude: 14.821016, longitude: 120.903708 },
      { latitude: 14.82125, longitude: 120.90374 },
      { latitude: 14.821647, longitude: 120.903884 },
      { latitude: 14.822233, longitude: 120.904097 },
      { latitude: 14.823521, longitude: 120.90457 },
      { latitude: 14.823436, longitude: 120.904762 },
      { latitude: 14.823429, longitude: 120.90478 },
      { latitude: 14.82341, longitude: 120.904878 },
      { latitude: 14.823416, longitude: 120.904916 },
      { latitude: 14.823432, longitude: 120.905075 },
      { latitude: 14.823449, longitude: 120.905141 },
      { latitude: 14.823453, longitude: 120.905291 },
      { latitude: 14.823512, longitude: 120.905537 },
      { latitude: 14.82351, longitude: 120.905569 },
      { latitude: 14.823493, longitude: 120.905596 },
      { latitude: 14.823352, longitude: 120.905662 },
      { latitude: 14.823411, longitude: 120.905876 },
      { latitude: 14.823484, longitude: 120.906111 },
      { latitude: 14.824089, longitude: 120.905885 },
      { latitude: 14.824351, longitude: 120.905785 },
      { latitude: 14.824449, longitude: 120.905747 },
      { latitude: 14.825155, longitude: 120.905492 },
      { latitude: 14.825627, longitude: 120.9053 },
      { latitude: 14.825906, longitude: 120.905236 },
      { latitude: 14.826004, longitude: 120.905205 },
      { latitude: 14.826084, longitude: 120.90519 },
      { latitude: 14.826244, longitude: 120.905159 },
      { latitude: 14.826284, longitude: 120.905155 },
      { latitude: 14.82678, longitude: 120.905123 },
      { latitude: 14.827101, longitude: 120.905112 },
      { latitude: 14.827346, longitude: 120.90512 },
      { latitude: 14.827827, longitude: 120.905173 },
      { latitude: 14.828254, longitude: 120.905199 },
      { latitude: 14.828991, longitude: 120.905207 },
      { latitude: 14.82909, longitude: 120.905206 },
      { latitude: 14.829236, longitude: 120.905211 },
      { latitude: 14.829459, longitude: 120.905204 },
      { latitude: 14.829492, longitude: 120.905204 },
      { latitude: 14.829627, longitude: 120.9052 },
      { latitude: 14.830029, longitude: 120.905202 },
      { latitude: 14.830215, longitude: 120.906211 },
      { latitude: 14.829814, longitude: 120.906344 },
      { latitude: 14.831791, longitude: 120.905126 },
      { latitude: 14.832275, longitude: 120.905095 },
      { latitude: 14.832404, longitude: 120.905087 },
      { latitude: 14.833073, longitude: 120.905025 },
      { latitude: 14.832611, longitude: 120.906898 },
      { latitude: 14.832694, longitude: 120.907004 },
      { latitude: 14.832715, longitude: 120.907033 },
      { latitude: 14.833199, longitude: 120.907692 },
      { latitude: 14.833499, longitude: 120.90812 },
      { latitude: 14.833805, longitude: 120.908523 },
      { latitude: 14.834905, longitude: 120.910079 },
      { latitude: 14.835446, longitude: 120.910779 },
      { latitude: 14.835593, longitude: 120.910923 },
      { latitude: 14.835733, longitude: 120.911094 },
      { latitude: 14.835842, longitude: 120.911232 },
      { latitude: 14.836042, longitude: 120.911541 },
      { latitude: 14.836169, longitude: 120.911704 },
      { latitude: 14.836292, longitude: 120.911904 },
      { latitude: 14.836566, longitude: 120.912281 },
      { latitude: 14.836848, longitude: 120.912659 },
      { latitude: 14.837088, longitude: 120.912985 },
      { latitude: 14.837175, longitude: 120.913109 },
      { latitude: 14.83713, longitude: 120.913227 },
      { latitude: 14.837048, longitude: 120.91432 },
    ],
  },
  {
    id: "bantayan-street",
    name: "Bantayan Street",
    aliases: ["bantayan street", "bantayan"],
    coordinates: [
      { latitude: 14.812462, longitude: 120.905027 },
      { latitude: 14.81219, longitude: 120.905793 },
      { latitude: 14.812105, longitude: 120.906033 },
      { latitude: 14.812071, longitude: 120.906163 },
      { latitude: 14.811881, longitude: 120.906789 },
      { latitude: 14.811843, longitude: 120.906923 },
      { latitude: 14.811798, longitude: 120.907124 },
      { latitude: 14.811733, longitude: 120.907532 },
      { latitude: 14.811718, longitude: 120.907731 },
      { latitude: 14.811708, longitude: 120.907854 },
      { latitude: 14.811705, longitude: 120.90799 },
      { latitude: 14.81171, longitude: 120.908106 },
      { latitude: 14.811748, longitude: 120.908335 },
      { latitude: 14.811835, longitude: 120.908569 },
      { latitude: 14.811901, longitude: 120.908746 },
      { latitude: 14.811958, longitude: 120.908886 },
      { latitude: 14.812, longitude: 120.908975 },
      { latitude: 14.812055, longitude: 120.909063 },
      { latitude: 14.81213, longitude: 120.909154 },
      { latitude: 14.81236, longitude: 120.909353 },
      { latitude: 14.812421, longitude: 120.909407 },
      { latitude: 14.812563, longitude: 120.909508 },
      { latitude: 14.812608, longitude: 120.909536 },
      { latitude: 14.812659, longitude: 120.909564 },
      { latitude: 14.812762, longitude: 120.90961 },
      { latitude: 14.812982, longitude: 120.909668 },
      { latitude: 14.813188, longitude: 120.909669 },
      { latitude: 14.813332, longitude: 120.909635 },
      { latitude: 14.813415, longitude: 120.909622 },
      { latitude: 14.813513, longitude: 120.909593 },
      { latitude: 14.813693, longitude: 120.909574 },
      { latitude: 14.813834, longitude: 120.909559 },
      { latitude: 14.813903, longitude: 120.909554 },
      { latitude: 14.814183, longitude: 120.909536 },
      { latitude: 14.815225, longitude: 120.909416 },
      { latitude: 14.815213, longitude: 120.908966 },
      { latitude: 14.815252, longitude: 120.908834 },
      { latitude: 14.81538, longitude: 120.908571 },
      { latitude: 14.815626, longitude: 120.908677 },
      { latitude: 14.815776, longitude: 120.908706 },
      { latitude: 14.81589, longitude: 120.908306 },
      { latitude: 14.815888, longitude: 120.908744 },
      { latitude: 14.816034, longitude: 120.90878 },
      { latitude: 14.816186, longitude: 120.908814 },
      { latitude: 14.816417, longitude: 120.908874 },
      { latitude: 14.816603, longitude: 120.908932 },
      { latitude: 14.816683, longitude: 120.90894 },
      { latitude: 14.816731, longitude: 120.908843 },
      { latitude: 14.816894, longitude: 120.908494 },
      { latitude: 14.817088, longitude: 120.908079 },
      { latitude: 14.817118, longitude: 120.908017 },
      { latitude: 14.817232, longitude: 120.908105 },
      { latitude: 14.817357, longitude: 120.908179 },
      { latitude: 14.81752, longitude: 120.908307 },
      { latitude: 14.817664, longitude: 120.908426 },
      { latitude: 14.818111, longitude: 120.908888 },
      { latitude: 14.818141, longitude: 120.908931 },
      { latitude: 14.81818, longitude: 120.909018 },
      { latitude: 14.818541, longitude: 120.909934 },
      { latitude: 14.818556, longitude: 120.909979 },
      { latitude: 14.818856, longitude: 120.911055 },
      { latitude: 14.819111, longitude: 120.910961 },
      { latitude: 14.819259, longitude: 120.910893 },
      { latitude: 14.81957, longitude: 120.911788 },
      { latitude: 14.819625, longitude: 120.911932 },
      { latitude: 14.819704, longitude: 120.91214 },
      { latitude: 14.819769, longitude: 120.91234 },
      { latitude: 14.819822, longitude: 120.912492 },
    ],
  },
  {
    id: "town-proper-streets",
    name: "Town Proper Streets",
    aliases: [
      "a santos",
      "a. santos street",
      "b enriquez",
      "b. enriquez street",
      "e eusebio",
      "e. eusebio street",
      "f baltazar",
      "f. baltazar street",
      "g atienza",
      "g. atienza street",
      "j p rizal",
      "j. p. rizal street",
      "jp rizal",
      "rizal street",
      "m de jesus",
      "m. de jesus street",
      "p castro",
      "p. castro street",
      "p galvez",
      "p. galvez street",
    ],
    coordinates: [
      { latitude: 14.816911, longitude: 120.902201 },
      { latitude: 14.817092, longitude: 120.902309 },
      { latitude: 14.817692, longitude: 120.902476 },
      { latitude: 14.817907, longitude: 120.90253 },
      { latitude: 14.818047, longitude: 120.902568 },
      { latitude: 14.81822, longitude: 120.902619 },
      { latitude: 14.818261, longitude: 120.902644 },
      { latitude: 14.818272, longitude: 120.902698 },
      { latitude: 14.818222, longitude: 120.903044 },
      { latitude: 14.818356, longitude: 120.90307 },
      { latitude: 14.818461, longitude: 120.903089 },
      { latitude: 14.818386, longitude: 120.90339 },
      { latitude: 14.818362, longitude: 120.903492 },
      { latitude: 14.818338, longitude: 120.9036 },
      { latitude: 14.818309, longitude: 120.90373 },
      { latitude: 14.818186, longitude: 120.904198 },
      { latitude: 14.818118, longitude: 120.904487 },
      { latitude: 14.818101, longitude: 120.904639 },
      { latitude: 14.817675, longitude: 120.904579 },
      { latitude: 14.817778, longitude: 120.903943 },
      { latitude: 14.818079, longitude: 120.904754 },
      { latitude: 14.817904, longitude: 120.905649 },
      { latitude: 14.817899, longitude: 120.905676 },
      { latitude: 14.817823, longitude: 120.906033 },
      { latitude: 14.817781, longitude: 120.906231 },
      { latitude: 14.817757, longitude: 120.906458 },
      { latitude: 14.817761, longitude: 120.906479 },
      { latitude: 14.817773, longitude: 120.906498 },
      { latitude: 14.817844, longitude: 120.906531 },
      { latitude: 14.817924, longitude: 120.906428 },
      { latitude: 14.81796, longitude: 120.906382 },
      { latitude: 14.818182, longitude: 120.906122 },
      { latitude: 14.8184, longitude: 120.905871 },
      { latitude: 14.818614, longitude: 120.905656 },
      { latitude: 14.818743, longitude: 120.905514 },
      { latitude: 14.818846, longitude: 120.905402 },
      { latitude: 14.818938, longitude: 120.9053 },
      { latitude: 14.819105, longitude: 120.90547 },
      { latitude: 14.819221, longitude: 120.905521 },
      { latitude: 14.819275, longitude: 120.905554 },
      { latitude: 14.819378, longitude: 120.905634 },
      { latitude: 14.8194, longitude: 120.905674 },
      { latitude: 14.819418, longitude: 120.905748 },
      { latitude: 14.819362, longitude: 120.906134 },
      { latitude: 14.819326, longitude: 120.907949 },
      { latitude: 14.81936, longitude: 120.907919 },
      { latitude: 14.819847, longitude: 120.907597 },
      { latitude: 14.820163, longitude: 120.907438 },
      { latitude: 14.820362, longitude: 120.907348 },
    ],
  },
];

function coordinateDistance(first: LatLng, second: LatLng) {
  const latitudeDistance = first.latitude - second.latitude;
  const longitudeDistance = first.longitude - second.longitude;
  return Math.sqrt(
    latitudeDistance * latitudeDistance + longitudeDistance * longitudeDistance,
  );
}

function roadAliasMatch(values: Array<string | undefined | null>) {
  const haystack = values.filter(Boolean).join(" ").toLowerCase();
  if (!haystack.trim()) return null;
  return (
    knownRoadPaths.find((road) =>
      road.aliases.some((alias) => haystack.includes(alias)),
    ) ?? null
  );
}

export function clampToBalagtas(coordinate: LatLng): LatLng {
  return {
    latitude: Math.min(
      Math.max(coordinate.latitude, BALAGTAS_LIMITS.minLat),
      BALAGTAS_LIMITS.maxLat,
    ),
    longitude: Math.min(
      Math.max(coordinate.longitude, BALAGTAS_LIMITS.minLng),
      BALAGTAS_LIMITS.maxLng,
    ),
  };
}

export function resolveBalagtasCoordinate(
  ...values: Array<string | undefined | null>
): LatLng | null {
  const haystack = values.filter(Boolean).join(" ").toLowerCase();
  if (!haystack.trim()) return null;

  const match = knownPlaces.find((place) =>
    place.aliases.some((alias) => haystack.includes(alias)),
  );
  return match ? clampToBalagtas(match.coordinate) : null;
}

export function resolveBalagtasRoadPath(
  ...values: Array<string | undefined | null>
): LatLng[] | null {
  const match = roadAliasMatch(values);
  return match ? match.coordinates.map(clampToBalagtas) : null;
}

export function matchBalagtasRoad(options: {
  latitude?: number;
  longitude?: number;
  location?: string;
  description?: string;
}) {
  const textMatch = roadAliasMatch([options.location, options.description]);
  if (textMatch) {
    return {
      id: textMatch.id,
      name: textMatch.name,
      path: textMatch.coordinates.map(clampToBalagtas),
      matchSource: "location_text" as const,
    };
  }

  if (
    typeof options.latitude !== "number" ||
    typeof options.longitude !== "number"
  )
    return null;

  const reportPoint = clampToBalagtas({
    latitude: options.latitude,
    longitude: options.longitude,
  });
  const nearest = knownRoadPaths
    .map((road) => ({
      road,
      distance: Math.min(
        ...road.coordinates.map((point) =>
          coordinateDistance(reportPoint, point),
        ),
      ),
    }))
    .sort((first, second) => first.distance - second.distance)[0];

  if (!nearest) return null;

  return {
    id: nearest.road.id,
    name: nearest.road.name,
    path: nearest.road.coordinates.map(clampToBalagtas),
    matchSource: "nearest_gps" as const,
  };
}

// ---- Utility functions (galing sa naunang session) ----
// Kapaki-pakinabang kung sakaling may road pa na naka-save sa Firestore na
// mayroong "teleport jump" (halimbawa mula sa napakalumang test report) —
// pinaghihiwalay nito ang path sa mga tuloy-tuloy na segment kapag may
// biglaang malayong lundag sa pagitan ng dalawang magkasunod na punto, para
// hindi guhitan ng diretsong linya ang malaking agwat.
function haversineKm(a: LatLng, b: LatLng) {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function splitPathIntoSegments(
  path: LatLng[],
  maxJumpKm = 0.6,
): LatLng[][] {
  if (!path.length) return [];
  const segments: LatLng[][] = [[path[0]]];

  for (let i = 1; i < path.length; i++) {
    const prev = path[i - 1];
    const current = path[i];
    if (haversineKm(prev, current) > maxJumpKm) {
      segments.push([current]);
    } else {
      segments[segments.length - 1].push(current);
    }
  }

  return segments.filter((segment) => segment.length > 1);
}

// ---- Idagdag na function: pagputol (trim) ng road sa loob lang ng Balagtas ----
// Dating problema: ang clampToBalagtas() ay "hinihila" ang mga malalayong
// points papunta sa gilid ng bounding box, kaya lumalabas na artificial na
// linya na dumadaan sa gilid (edge) ng box. Ang tamang paraan: PUTULIN
// (i-filter out) na lang ang mga points na tunay na lumalabas sa Balagtas.
export function trimPathToBalagtas(path: LatLng[]): LatLng[] {
  const padding = 0.01;
  return path.filter(
    (point) =>
      point.latitude >= BALAGTAS_LIMITS.minLat - padding &&
      point.latitude <= BALAGTAS_LIMITS.maxLat + padding &&
      point.longitude >= BALAGTAS_LIMITS.minLng - padding &&
      point.longitude <= BALAGTAS_LIMITS.maxLng + padding,
  );
}

export function getBalagtasRoadSegments(path: LatLng[]): LatLng[][] {
  const trimmed = trimPathToBalagtas(path);
  return splitPathIntoSegments(trimmed, 0.4);
}

// ---- TEXT-ONLY na road match (walang GPS fallback) ----
// Ginagamit ito sa reports.ts: text match muna sa 6 MAJOR/named roads,
// kung walang match, saka gagamitin ang BUONG road network (findNearestRoad)
// para sa mas tumpak/localized na resulta.
export function matchNamedRoadByText(
  location?: string | null,
  description?: string | null,
) {
  const match = roadAliasMatch([location, description]);
  if (!match) return null;

  return {
    id: match.id,
    name: match.name,
    path: match.coordinates.map(clampToBalagtas),
    matchSource: "location_text" as const,
  };
}
