import { centerStatusLabel } from '@/services/evacuationCenterMetrics';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { LatLng } from 'react-native-maps';
import { BalagtasStreetMap } from '@/components/map/BalagtasStreetMap';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { StatusInfoButton } from '@/components/common/StatusInfoButton';

import { AppHeader } from '@/components/layout/AppHeader';
import { MapBottomSheet } from '@/components/map/MapBottomSheet';
import { MapLegend } from '@/components/map/MapLegend';
import { getBalagtasRoadSegmentsPolygon, isPointInBalagtas } from '@/services/balagtasBoundary';
import type { Road } from '@/components/map/RoadCard';
import { watchEvacuationCenters, watchRoads } from '@/services/mapData';
import { useDeviceLocation } from '@/hooks/useDeviceLocation';
import { locationStatusMessage } from '@/services/deviceLocation';
import { directDistanceMeters, isAvailableEvacuationCenter, mapDirectionsUrl, nearestAvailableEvacuationCenter } from '@/services/mapNavigation';
import { useLanguage } from '@/contexts/LanguageContext';
import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';
import type { EvacuationCenter } from '@/components/map/EvacuationCenterCard';

function markerCoordinate(center: EvacuationCenter): LatLng | null {
  if (typeof center.latitude !== 'number' || !Number.isFinite(center.latitude) || typeof center.longitude !== 'number' || !Number.isFinite(center.longitude)) return null;
  return { latitude: center.latitude, longitude: center.longitude };
}

export default function EvacuationScreen() {
  const [roads, setRoads] = useState<Road[]>([]);
  useEffect(() => watchRoads(setRoads), []);
  const [centers, setCenters] = useState<EvacuationCenter[]>([]);
  const [selected, setSelected] = useState<EvacuationCenter | null>(null);
  const { location: currentLocation, accuracy, status: locationStatus } = useDeviceLocation();
  const [centerSyncState, setCenterSyncState] = useState<'unknown' | 'cached' | 'verified'>('unknown');
  const [recenterRevision, setRecenterRevision] = useState(0);
  const { t } = useLanguage();
  const showMessage = (title: string, message: string) => Alert.alert(t(title), t(message));

  useEffect(() => watchEvacuationCenters(setCenters, () => { setCenters([]); setCenterSyncState('unknown'); }, setCenterSyncState), []);

  const balagtasCenters = useMemo(() => centers.filter(center => {
    const coordinate = markerCoordinate(center);
    return coordinate !== null && isPointInBalagtas(coordinate);
  }), [centers]);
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
  const nearestCenter = useMemo(() => currentLocation && centerSyncState === 'verified'
    ? nearestAvailableEvacuationCenter(currentLocation, balagtasCenters)
    : null, [balagtasCenters, centerSyncState, currentLocation]);

  const navigate = (center: EvacuationCenter) => {
    if (!currentLocation) {
      showMessage('Current location unavailable', locationStatusMessage(locationStatus, accuracy));
      return;
    }
    if (centerSyncState !== 'verified' || !isAvailableEvacuationCenter(center)) {
      showMessage('Destination availability unverified', 'Connect to refresh evacuation center availability before opening directions.');
      return;
    }
    Linking.openURL(mapDirectionsUrl(center, currentLocation)).catch(() => {
      showMessage('Directions unavailable', 'Could not open driving directions. Check your connection and maps app.');
    });
  };

  const selectedCenter = selected ? balagtasCenters.find(center => center.id === selected.id) ?? null : null;
  const selectedDistance = selectedCenter && currentLocation && markerCoordinate(selectedCenter)
    ? directDistanceMeters(currentLocation, markerCoordinate(selectedCenter)!)
    : null;

  return (
    <View style={styles.screen}>
      <AppHeader />
      <View style={styles.map}>
        <BalagtasStreetMap data={mapData} selectedCenterId={selectedCenter?.id} recenterLocationRequest={recenterRevision} evacuationCenterMap creditsPosition="topleft" onCenter={id => setSelected(balagtasCenters.find(center => center.id === id) ?? null)} onRoad={() => undefined} />

        <MapLegend />
        {centerSyncState !== 'verified' ? <StatusInfoButton label="Evacuation center status" style={styles.centerInfo}
          icon={centerSyncState === 'cached' ? 'cloud-offline-outline' : 'information-circle-outline'}
          message={centerSyncState === 'cached' ? 'Showing saved evacuation data. Center availability cannot be verified offline.' : 'Evacuation center availability is unverified. Connect to refresh.'} /> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={t('Recenter map on my current location')} disabled={!currentLocation && locationStatus === 'checking'} style={[styles.recenterButton, !mapLocation && styles.recenterButtonDisabled]} onPress={() => {
          if (mapLocation) setRecenterRevision(value => value + 1);
          else showMessage('Current location unavailable', currentLocation ? 'Your current location is outside the Balagtas map area.' : locationStatusMessage(locationStatus, accuracy));
        }}>
          <Ionicons name="locate" size={21} color={mapLocation ? colors.primary : colors.text.disabled} />
        </Pressable>
      </View>

      <MapBottomSheet
        collapsedHeight={72}
        handleContent={<Text style={styles.hint}>SWIPE UP FOR EVACUATION CENTERS</Text>}
        floatingAction={(
          <Pressable accessibilityRole="button" accessibilityLabel={t('Nearest Evacuation')} disabled={!currentLocation && locationStatus === 'checking'} onPress={() => {
            if (!currentLocation) showMessage('Current location unavailable', locationStatusMessage(locationStatus, accuracy));
            else if (centerSyncState !== 'verified') showMessage('Availability unverified', 'Connect to refresh evacuation center availability before choosing a destination.');
            else if (!nearestCenter) showMessage('No available evacuation center', 'No open evacuation center with space available was found.');
            else setSelected(nearestCenter.center);
          }} style={[styles.nearest, (!currentLocation || centerSyncState !== 'verified' || !nearestCenter) && styles.nearestUnavailable]}>
            <Ionicons name="navigate" size={18} color="#FFF" />
            <Text style={styles.nearestText}>Nearest Evacuation</Text>
          </Pressable>
        )}
        isDetail={Boolean(selectedCenter)} onSwipeDown={() => setSelected(null)}>
        {selectedCenter ? (
          <View style={styles.detail}>
            <Pressable onPress={() => setSelected(null)}>
              <Text style={styles.back}>‹  Back to list</Text>
            </Pressable>
            <View style={styles.detailTitle}>
              <Text style={styles.centerName}>{selectedCenter.name}</Text>
              <Text style={[styles.status, selectedCenter.status === 'FULL' && styles.full, selectedCenter.status === 'CLOSED' && styles.closed, selectedCenter.status === 'UNAVAILABLE' && styles.closed]}>{centerStatusLabel(selectedCenter.status)}</Text>
            </View>
            <Text style={styles.meta}>Record ID: {selectedCenter.displayId || selectedCenter.id}</Text>
            <Text style={styles.meta}>Occupancy</Text>
            <Text style={styles.value}>{selectedCenter.occupancy} · {selectedCenter.occupancySummary?.state === 'matched' || !selectedCenter.occupancySummary
              ? `${selectedCenter.occupancySummary?.available ?? selectedCenter.availableSpace ?? 'Unknown'} spaces available`
              : 'Availability needs review'}</Text>
            <View style={styles.progress}>
              <View style={[styles.progressFill, { width: `${Math.min(100, Math.round(((selectedCenter.occupancySummary ? selectedCenter.occupancySummary.confirmed ?? 0 : selectedCenter.occupied) / Math.max(selectedCenter.capacity, 1)) * 100))}%` }]} />
            </View>
            <Text style={styles.meta}>Location</Text>
            <Text style={styles.value}>{selectedCenter.address}</Text>
            <Text style={styles.landmark}>{selectedCenter.description}</Text>
            {selectedCenter.status === 'UNAVAILABLE' && selectedCenter.deactivationReason ? <Text style={styles.landmark}>{selectedCenter.deactivationReason}</Text> : null}
            {selectedDistance !== null ? <Text style={styles.landmark}>Direct distance from your current location: {(selectedDistance / 1000).toFixed(1)} km. Driving distance may differ.</Text> : null}
            <Text style={styles.landmark}>Google Maps driving directions are not checked for flood safety.</Text>
            <Pressable disabled={!currentLocation || centerSyncState !== 'verified' || !isAvailableEvacuationCenter(selectedCenter)} onPress={() => navigate(selectedCenter)} style={[styles.navigate, (!currentLocation || centerSyncState !== 'verified' || !isAvailableEvacuationCenter(selectedCenter)) && styles.navigateDisabled]}>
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
                  <Text style={[styles.status, center.status === 'FULL' && styles.full, center.status === 'CLOSED' && styles.closed, center.status === 'UNAVAILABLE' && styles.closed]}>{centerStatusLabel(center.status)}</Text>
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
  centerInfo: { position: 'absolute', bottom: 116, left: spacing.md, zIndex: 4, borderRadius: 22, backgroundColor: colors.background.elevated, elevation: 3 },
  recenterButton: { position: 'absolute', top: 62, right: spacing.md, width: 44, height: 44, zIndex: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background.elevated, borderRadius: 22, elevation: 3 },
  recenterButtonDisabled: { opacity: 0.7 },
  currentMarker: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(59,130,246,0.18)', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(59,130,246,0.28)', ...shadows.sm },
  currentMarkerInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#2563EB', borderWidth: 3, borderColor: colors.background.default },
  pin: { width: 40, height: 48, alignItems: 'center' },
  pinIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.background.default, ...shadows.md },
  pinTip: { width: 15, height: 15, marginTop: -10, backgroundColor: colors.primary, transform: [{ rotate: '45deg' }], borderRightWidth: 3, borderBottomWidth: 3, borderColor: colors.background.default },
  nearest: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: '#DC2626', paddingHorizontal: 18, paddingVertical: 13, borderRadius: radius.full, ...shadows.md },
  nearestUnavailable: { opacity: 0.72 },
  nearestText: { ...typography.styles.button, color: '#FFF', flexShrink: 1 },
  listContent: { flex: 1 },
  hint: { ...typography.styles.caption, fontFamily: fontFamily.medium, textAlign: 'center', color: colors.text.secondary },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: colors.border.default },
  rowCopy: { flex: 1 },
  rowName: { ...typography.styles.body, fontFamily: fontFamily.semibold, color: colors.text.primary },
  rowMeta: { ...typography.styles.caption, color: colors.text.secondary, marginTop: 2 },
  status: { ...typography.styles.caption, fontFamily: fontFamily.bold, color: colors.success, backgroundColor: '#EAF9EF', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 20 },
  full: { color: colors.danger, backgroundColor: '#FDEEEE' },
  closed: { color: colors.text.secondary, backgroundColor: '#F3F4F6' },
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
  navigateDisabled: { opacity: 0.5 },
  navigateText: { ...typography.styles.button, fontSize: 16, color: '#FFF' },
  empty: { ...typography.styles.body, color: colors.text.secondary, textAlign: 'center', paddingVertical: spacing.xl },
});
