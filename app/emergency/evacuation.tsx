import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { LatLng } from 'react-native-maps';
import { BalagtasStreetMap } from '@/components/map/BalagtasStreetMap';

import { AppHeader } from '@/components/layout/AppHeader';
import { MapBottomSheet } from '@/components/map/MapBottomSheet';
import { MapLegend } from '@/components/map/MapLegend';
import { getBalagtasRoadSegmentsPolygon, isPointInBalagtas } from '@/services/balagtasBoundary';
import type { Road } from '@/components/map/RoadCard';
import { watchEvacuationCenters, watchRoads } from '@/services/mapData';
import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';
import type { EvacuationCenter } from '@/components/map/EvacuationCenterCard';

function markerCoordinate(center: EvacuationCenter): LatLng | null {
  if (typeof center.latitude !== 'number' || !Number.isFinite(center.latitude) || typeof center.longitude !== 'number' || !Number.isFinite(center.longitude)) return null;
  return { latitude: center.latitude, longitude: center.longitude };
}

function distanceMeters(a: LatLng, b: LatLng) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadius = 6371000;
  const latDelta = toRad(b.latitude - a.latitude);
  const lngDelta = toRad(b.longitude - a.longitude);
  const startLat = toRad(a.latitude);
  const endLat = toRad(b.latitude);
  const h =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(startLat) * Math.cos(endLat) * Math.sin(lngDelta / 2) ** 2;

  return 2 * earthRadius * Math.asin(Math.sqrt(h));
}

export default function EvacuationScreen() {
  const [roads, setRoads] = useState<Road[]>([]);
  useEffect(() => watchRoads(setRoads), []);
  const [centers, setCenters] = useState<EvacuationCenter[]>([]);
  const [selected, setSelected] = useState<EvacuationCenter | null>(null);
  const [currentLocation, setCurrentLocation] = useState<LatLng | null>(null);

  useEffect(() => watchEvacuationCenters(setCenters, () => setCenters([])), []);

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;

    async function startLocationUpdates() {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') return;

      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCurrentLocation({ latitude: location.coords.latitude, longitude: location.coords.longitude });

      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 15 },
        (nextLocation) => setCurrentLocation({
          latitude: nextLocation.coords.latitude,
          longitude: nextLocation.coords.longitude,
        }),
      );
    }

    startLocationUpdates().catch((error) => console.error('Emergency location failed:', error));
    return () => subscription?.remove();
  }, []);

  const balagtasCenters = useMemo(() => centers.filter(center => {
    const coordinate = markerCoordinate(center);
    return coordinate !== null && isPointInBalagtas(coordinate);
  }), [centers]);
  const centerMarkers = useMemo(() => balagtasCenters.flatMap(center => {
    const coordinate = markerCoordinate(center);
    return coordinate ? [{ center, coordinate }] : [];
  }), [balagtasCenters]);

  const mapLocation = currentLocation && isPointInBalagtas(currentLocation) ? currentLocation : null;
  const mapData = useMemo(() => ({
    centers: balagtasCenters,
    roads: roads.map(road => {
      const location = typeof road.latitude === 'number' && typeof road.longitude === 'number'
        ? { latitude: road.latitude, longitude: road.longitude }
        : null;
      const keepLocation = location !== null && isPointInBalagtas(location);
      return {
        ...road,
        latitude: keepLocation ? road.latitude : undefined,
        longitude: keepLocation ? road.longitude : undefined,
        affectedEnd: road.affectedEnd && isPointInBalagtas(road.affectedEnd) ? road.affectedEnd : undefined,
        segments: road.path ? getBalagtasRoadSegmentsPolygon(road.path) : [],
      };
    }).filter(road => road.segments.length > 0 || typeof road.latitude === 'number' || road.affectedEnd !== undefined),
    currentLocation: mapLocation,
    tab: 'evacuation-centers',
  }), [balagtasCenters, roads, mapLocation]);
  const nearestCenter = useMemo(() => {
    if (!centerMarkers.length) return null;
    if (!currentLocation) return centerMarkers[0].center;

    return centerMarkers.reduce((nearest, item) => (
      distanceMeters(currentLocation, item.coordinate) < distanceMeters(currentLocation, nearest.coordinate)
        ? item
        : nearest
    ), centerMarkers[0]).center;
  }, [centerMarkers, currentLocation]);

  const navigate = (center: EvacuationCenter) => {
    const coordinate = markerCoordinate(center);
    const query = coordinate ? `${coordinate.latitude},${coordinate.longitude}` : `${center.name}, ${center.address}, Balagtas Bulacan`;
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
  };

  return (
    <View style={styles.screen}>
      <AppHeader />
      <View style={styles.map}>
        <BalagtasStreetMap data={mapData} selectedCenterId={selected?.id} evacuationCenterMap onCenter={id => setSelected(balagtasCenters.find(center => center.id === id) ?? null)} onRoad={() => undefined} />

        <MapLegend />
      </View>

      <MapBottomSheet
        collapsedHeight={72}
        handleContent={<Text style={styles.hint}>SWIPE UP FOR EVACUATION CENTERS</Text>}
        floatingAction={nearestCenter ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Nearest Evacuation" onPress={() => setSelected(nearestCenter)} style={styles.nearest}>
            <Ionicons name="navigate" size={18} color="#FFF" />
            <Text style={styles.nearestText}>Nearest Evacuation</Text>
          </Pressable>
        ) : null}
        isDetail={Boolean(selected)} onSwipeDown={() => setSelected(null)}>
        {selected ? (
          <View style={styles.detail}>
            <Pressable onPress={() => setSelected(null)}>
              <Text style={styles.back}>‹  Back to list</Text>
            </Pressable>
            <View style={styles.detailTitle}>
              <Text style={styles.centerName}>{selected.name}</Text>
              <Text style={[styles.status, selected.status === 'FULL' && styles.full]}>{selected.status}</Text>
            </View>
            <Text style={styles.meta}>Record ID: {selected.displayId || selected.id}</Text>
            <Text style={styles.meta}>Occupancy</Text>
            <Text style={styles.value}>{selected.occupancy} people</Text>
            <View style={styles.progress}>
              <View style={[styles.progressFill, { width: `${Math.round((selected.occupied / Math.max(selected.capacity, 1)) * 100)}%` }]} />
            </View>
            <Text style={styles.meta}>Location</Text>
            <Text style={styles.value}>{selected.address}</Text>
            <Text style={styles.landmark}>{selected.description}</Text>
            <Pressable onPress={() => navigate(selected)} style={styles.navigate}>
              <Text style={styles.navigateText}>Navigate Now</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.listContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {balagtasCenters.length ? balagtasCenters.map((center) => (
                <Pressable key={center.id} onPress={() => setSelected(center)} style={styles.row}>
                  <View style={styles.rowCopy}>
                    <Text style={styles.rowName}>{center.name}</Text>
                    <Text style={styles.rowMeta}>{center.displayId || center.id} · {center.occupancy} occupancy</Text>
                  </View>
                  <Text style={[styles.status, center.status === 'FULL' && styles.full]}>{center.status}</Text>
                </Pressable>
              )) : <Text style={styles.empty}>No evacuation centers found.</Text>}
            </ScrollView>
          </View>
        )}
      </MapBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFF' },
  map: { flex: 1, backgroundColor: '#B7CCCE', position: 'relative', overflow: 'hidden' },
  currentMarker: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(59,130,246,0.18)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(59,130,246,0.28)', ...shadows.sm },
  currentMarkerInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#2563EB', borderWidth: 3, borderColor: colors.background.default },
  pin: { width: 40, height: 48, alignItems: 'center' },
  pinIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.background.default, ...shadows.md },
  pinTip: { width: 15, height: 15, marginTop: -10, backgroundColor: colors.primary, transform: [{ rotate: '45deg' }], borderRightWidth: 3, borderBottomWidth: 3, borderColor: colors.background.default },
  nearest: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: '#DC2626', paddingHorizontal: 18, paddingVertical: 13, borderRadius: radius.full, ...shadows.md },
  nearestText: { ...typography.styles.button, color: '#FFF', flexShrink: 1 },
  listContent: { flex: 1 },
  hint: { ...typography.styles.caption, fontFamily: fontFamily.medium, textAlign: 'center', color: colors.text.secondary },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: colors.border.default },
  rowCopy: { flex: 1 },
  rowName: { ...typography.styles.body, fontFamily: fontFamily.semibold, color: colors.text.primary },
  rowMeta: { ...typography.styles.caption, color: colors.text.secondary, marginTop: 2 },
  status: { ...typography.styles.caption, fontFamily: fontFamily.bold, color: colors.success, backgroundColor: '#EAF9EF', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 20 },
  full: { color: colors.danger, backgroundColor: '#FDEEEE' },
  detail: { flex: 1, gap: spacing.sm, paddingBottom: spacing.md },
  back: { ...typography.styles.button, color: '#DC2626', marginBottom: spacing.xs },
  detailTitle: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  centerName: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 22, lineHeight: 29, flex: 1, color: colors.text.primary },
  meta: { ...typography.styles.caption, fontFamily: fontFamily.semibold, color: colors.text.secondary, marginTop: spacing.xs },
  value: { ...typography.styles.body, color: colors.text.primary },
  landmark: { ...typography.styles.caption, color: colors.text.secondary },
  progress: { height: 8, borderRadius: 4, backgroundColor: colors.border.default, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#DC2626' },
  navigate: { marginTop: spacing.sm, backgroundColor: '#DC2626', paddingVertical: 14, borderRadius: radius.md, alignItems: 'center' },
  navigateText: { ...typography.styles.button, fontSize: 16, color: '#FFF' },
  empty: { ...typography.styles.body, color: colors.text.secondary, textAlign: 'center', paddingVertical: spacing.xl },
});
