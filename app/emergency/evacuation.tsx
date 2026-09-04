import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polygon, type LatLng, type Region } from 'react-native-maps';

import { AppHeader } from '@/components/layout/AppHeader';
import { MapBottomSheet } from '@/components/map/MapBottomSheet';
import { MapLegend } from '@/components/map/MapLegend';
import { BALAGTAS_BOUNDARY, MASK_OUTER } from '@/services/balagtasBoundary';
import { BALAGTAS_LIMITS, BALAGTAS_REGION, clampToBalagtas } from '@/services/balagtasLocations';
import { watchEvacuationCenters } from '@/services/mapData';
import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';
import type { EvacuationCenter } from '@/components/map/EvacuationCenterCard';

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function markerCoordinate(center: EvacuationCenter, index: number): LatLng {
  if (typeof center.latitude === 'number' && typeof center.longitude === 'number') {
    return clampToBalagtas({ latitude: center.latitude, longitude: center.longitude });
  }

  return clampToBalagtas({
    latitude: BALAGTAS_REGION.latitude + ((index % 3) - 1) * 0.004,
    longitude: BALAGTAS_REGION.longitude + (Math.floor(index / 3) - 1) * 0.004,
  });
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
  const [centers, setCenters] = useState<EvacuationCenter[]>([]);
  const [selected, setSelected] = useState<EvacuationCenter | null>(null);
  const [currentLocation, setCurrentLocation] = useState<LatLng | null>(null);
  const [region, setRegion] = useState<Region>(BALAGTAS_REGION);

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

  const centerMarkers = useMemo(() => centers.map((center, index) => ({
    center,
    coordinate: markerCoordinate(center, index),
  })), [centers]);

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
    const coordinate = markerCoordinate(center, centers.findIndex((item) => item.id === center.id));
    const query = `${coordinate.latitude},${coordinate.longitude}`;
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
  };

  return (
    <View style={styles.screen}>
      <AppHeader />
      <View style={styles.map}>
        <MapView
          style={StyleSheet.absoluteFill}
          region={region}
          minZoomLevel={13}
          maxZoomLevel={18}
          rotateEnabled={false}
          pitchEnabled={false}
          toolbarEnabled={false}
          onRegionChangeComplete={(nextRegion) => setRegion({
            latitude: clamp(nextRegion.latitude, BALAGTAS_LIMITS.minLat, BALAGTAS_LIMITS.maxLat),
            longitude: clamp(nextRegion.longitude, BALAGTAS_LIMITS.minLng, BALAGTAS_LIMITS.maxLng),
            latitudeDelta: clamp(nextRegion.latitudeDelta, BALAGTAS_LIMITS.minDelta, BALAGTAS_LIMITS.maxDelta),
            longitudeDelta: clamp(nextRegion.longitudeDelta, BALAGTAS_LIMITS.minDelta, BALAGTAS_LIMITS.maxDelta),
          })}
          showsUserLocation={false}
          showsMyLocationButton
        >
          <Polygon
            coordinates={MASK_OUTER}
            holes={[BALAGTAS_BOUNDARY]}
            fillColor="rgba(230, 232, 230, 0.86)"
            strokeColor="rgba(37, 99, 235, 0.58)"
            strokeWidth={2}
          />

          {currentLocation ? (
            <Marker coordinate={currentLocation} title="You are here">
              <View style={styles.currentMarker}>
                <View style={styles.currentMarkerInner} />
              </View>
            </Marker>
          ) : null}

          {centerMarkers.map(({ center, coordinate }) => (
            <Marker
              key={center.id}
              coordinate={coordinate}
              title={center.name}
              description={`${center.status} - ${center.occupancy}`}
              onPress={() => setSelected(center)}
            >
              <View style={styles.pin}>
                <View style={styles.pinIcon}>
                  <Ionicons name="home" size={18} color="#FFF" />
                </View>
                <View style={styles.pinTip} />
              </View>
            </Marker>
          ))}
        </MapView>

        <MapLegend />
        {nearestCenter ? (
          <Pressable onPress={() => setSelected(nearestCenter)} style={styles.nearest}>
            <Ionicons name="navigate" size={18} color="#FFF" />
            <Text style={styles.nearestText}>Nearest Evacuation</Text>
          </Pressable>
        ) : null}
      </View>

      <MapBottomSheet isDetail={Boolean(selected)} onSwipeDown={() => setSelected(null)}>
        {selected ? (
          <View style={styles.detail}>
            <Pressable onPress={() => setSelected(null)}>
              <Text style={styles.back}>‹  Back to list</Text>
            </Pressable>
            <View style={styles.detailTitle}>
              <Text style={styles.centerName}>{selected.name}</Text>
              <Text style={[styles.status, selected.status === 'FULL' && styles.full]}>{selected.status}</Text>
            </View>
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
            <Text style={styles.hint}>SWIPE UP FOR EVACUATION CENTERS</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {centers.length ? centers.map((center) => (
                <Pressable key={center.id} onPress={() => setSelected(center)} style={styles.row}>
                  <View style={styles.rowCopy}>
                    <Text style={styles.rowName}>{center.name}</Text>
                    <Text style={styles.rowMeta}>{center.occupancy} occupancy</Text>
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
  nearest: { position: 'absolute', bottom: 22, alignSelf: 'center', flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: '#DC2626', paddingHorizontal: 18, paddingVertical: 13, borderRadius: radius.full, ...shadows.md },
  nearestText: { ...typography.styles.button, color: '#FFF' },
  listContent: { flex: 1 },
  hint: { ...typography.styles.caption, fontFamily: fontFamily.medium, textAlign: 'center', color: colors.text.secondary, marginBottom: spacing.sm },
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
