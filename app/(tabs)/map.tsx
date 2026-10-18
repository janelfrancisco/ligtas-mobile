import * as Location from "expo-location";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { LatLng } from "react-native-maps";
import { BalagtasStreetMap } from "@/components/map/BalagtasStreetMap";

import { AppHeader } from "@/components/layout/AppHeader";
import {
  EvacuationCenterCard,
  type EvacuationCenter,
} from "@/components/map/EvacuationCenterCard";
import { EvacuationCenterDetails } from "@/components/map/EvacuationCenterDetails";
import { MapBottomSheet } from "@/components/map/MapBottomSheet";
import { MapDetailBottomSheet } from "@/components/map/MapDetailBottomSheet";
import { MapLegend } from "@/components/map/MapLegend";
import {
  MapSegmentControl,
  type MapTab,
} from "@/components/map/MapSegmentControl";
import { RoadCard, type Road } from "@/components/map/RoadCard";
import { RoadDetails } from "@/components/map/RoadDetails";
import { getBalagtasRoadSegmentsPolygon } from "@/services/balagtasBoundary";
import { watchEvacuationCenters, watchRoads } from "@/services/mapData";
import { colors, fontFamily, spacing, typography } from "@/theme";

function roadSegments(road: Road): LatLng[][] {
  if (!road.path?.length) return [];
  return getBalagtasRoadSegmentsPolygon(road.path);
}

export default function MapTabScreen() {
  const [selectedTab, setSelectedTab] = useState<MapTab>("evacuation-centers");
  const [evacuationCenters, setEvacuationCenters] = useState<
    EvacuationCenter[]
  >([]);
  const [search, setSearch] = useState("");
  const [loaded, setLoaded] = useState({ centers: false, roads: false });
  const [dataError, setDataError] = useState({ centers: false, roads: false });
  const [locationHint, setLocationHint] = useState("Finding your location…");
  const [roads, setRoads] = useState<Road[]>([]);
  const [currentLocation, setCurrentLocation] = useState<LatLng | null>(null);
  const [selectedCenterId, setSelectedCenterId] = useState<string | null>(null);
  const [selectedRoadId, setSelectedRoadId] = useState<string | null>(null);
  const selectedCenter = evacuationCenters.find(center => center.id === selectedCenterId) ?? null;
  const selectedRoad = roads.find(road => road.id === selectedRoadId) ?? null;

  useEffect(() => {
    const unsubscribeCenters = watchEvacuationCenters(items => { setEvacuationCenters(items); setLoaded(value => ({ ...value, centers: true })); setDataError(value => ({ ...value, centers: false })); }, () => { setLoaded(value => ({ ...value, centers: true })); setDataError(value => ({ ...value, centers: true })); });
    const unsubscribeRoads = watchRoads(items => { setRoads(items); setLoaded(value => ({ ...value, roads: true })); setDataError(value => ({ ...value, roads: false })); }, () => { setLoaded(value => ({ ...value, roads: true })); setDataError(value => ({ ...value, roads: true })); });
    return () => {
      unsubscribeCenters();
      unsubscribeRoads();
    };
  }, []);

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;

    async function startLocationUpdates() {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (permission.status !== "granted") { setLocationHint("Enable location in your phone settings to see your position."); return; }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      if (cancelled) return;
      setLocationHint("");
      setCurrentLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 10 },
        (nextLocation) => {
          if (cancelled) return;
          setCurrentLocation({
            latitude: nextLocation.coords.latitude,
            longitude: nextLocation.coords.longitude,
          });
        },
      );
      if (cancelled) subscription.remove();
    }

    startLocationUpdates().catch(() => { if (!cancelled) setLocationHint("Location unavailable. You can still browse the map."); });

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, []);

  const mapData = useMemo(() => ({
    centers: evacuationCenters,
    roads: roads.map(road => ({ id: road.id, name: road.name, status: road.status, segments: roadSegments(road) })),
    currentLocation,
    tab: selectedTab,
  }), [evacuationCenters, roads, currentLocation, selectedTab]);

  const clearSelection = () => {
    setSelectedCenterId(null);
    setSelectedRoadId(null);
  };
  const showCenterDetails = (id: string) => {
    setSelectedRoadId(null);
    setSelectedCenterId(id);
  };
  const showRoadDetails = (id: string) => {
    setSelectedCenterId(null);
    setSelectedRoadId(id);
  };
  const query = search.trim().toLowerCase();
  const centersInList = evacuationCenters.filter(center => [center.name, center.address, center.status].join(" ").toLowerCase().includes(query));
  const roadsInList = roads.filter(road => [road.name, road.location, road.description, road.status].join(" ").toLowerCase().includes(query));
  const isCenters = selectedTab === "evacuation-centers";
  const isLoading = !(isCenters ? loaded.centers : loaded.roads);
  const hasError = isCenters ? dataError.centers : dataError.roads;
  const visibleItems =
    selectedTab === "evacuation-centers"
      ? centersInList.map((center) => (
          <EvacuationCenterCard
            key={center.id}
            {...center}
            onPress={center => showCenterDetails(center.id)}
          />
        ))
      : roadsInList.map((road) => (
          <RoadCard key={road.id} {...road} onPress={road => showRoadDetails(road.id)} />
        ));
  const emptyText = query ? "No matching locations. Try a different name or address." :
    selectedTab === "evacuation-centers"
      ? "No evacuation centers found yet."
      : "No road updates found yet.";

  return (
    <View style={styles.screen}>
      <AppHeader />
      <View
        style={styles.map}
        accessibilityLabel="Live Balagtas map"
      >
        <BalagtasStreetMap
          data={mapData}
          selectedCenterId={selectedCenter?.id}
          selectedRoadId={selectedRoad?.id}
          onCenter={showCenterDetails}
          onRoad={showRoadDetails}
        />
        <MapLegend />
      </View>
      <MapBottomSheet
        isDetail={Boolean(selectedCenter || selectedRoad)}
        onSwipeDown={
          selectedCenter || selectedRoad ? clearSelection : undefined
        }
      >
        {selectedCenter || selectedRoad ? (
          <MapDetailBottomSheet onBackToList={clearSelection}>
            {selectedCenter ? (
              <EvacuationCenterDetails center={selectedCenter} />
            ) : null}
            {selectedRoad ? <RoadDetails road={selectedRoad} /> : null}
          </MapDetailBottomSheet>
        ) : (
          <View style={styles.listContent}>
            <Text style={styles.swipeHint}>Tap the handle or swipe up for locations</Text>
            <MapSegmentControl value={selectedTab} onChange={tab => { setSelectedTab(tab); setSearch(""); clearSelection(); }} />
            <View style={styles.searchRow}>
              <TextInput style={styles.search} value={search} onChangeText={setSearch} placeholder={isCenters ? "Search centers or address" : "Search roads or condition"} placeholderTextColor={colors.text.disabled} accessibilityLabel="Search map locations" returnKeyType="search" autoCorrect={false} />
              {search ? <Pressable accessibilityRole="button" accessibilityLabel="Clear location search" onPress={() => setSearch("")} style={styles.clearSearch}><Text style={{ color: colors.primary }}>Clear</Text></Pressable> : null}
            </View>
            <Text style={styles.listMeta}>{isLoading ? "Loading updates…" : (isCenters ? centersInList.length : roadsInList.length) + " " + (isCenters ? "centers" : "roads")}{query ? " matching your search" : " · tap to view on map"}</Text>
            {locationHint ? <Text style={styles.locationHint}>{locationHint}</Text> : null}
            {hasError ? <Text accessibilityRole="alert" style={styles.errorText}>Updates could not be loaded. Check your connection; the list may be out of date.</Text> : null}
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={styles.scrollList}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.list}
            >
              {isLoading ? <ActivityIndicator style={{ marginVertical: spacing.lg }} color={colors.primary} accessibilityLabel="Loading map locations" /> : visibleItems.length > 0 ? (
                visibleItems
              ) : (
                <Text style={styles.emptyText}>{emptyText}</Text>
              )}
            </ScrollView>
          </View>
        )}
      </MapBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background.default },
  map: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: "#B7CCCE",
    position: "relative",
  },
  swipeHint: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    color: colors.text.secondary,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 18,
    marginBottom: spacing.xs,
  },
  emptyText: {
    ...typography.styles.body,
    color: colors.text.secondary,
    textAlign: "center",
    paddingVertical: spacing.lg,
  },
  searchRow: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: colors.border.default, borderRadius: 12, backgroundColor: colors.surface.card, marginTop: spacing.sm },
  search: { flex: 1, minHeight: 44, paddingHorizontal: 12, color: colors.text.primary, fontSize: 14 },
  clearSearch: { padding: 12 },
  listMeta: { fontSize: 12, color: colors.text.secondary, marginTop: 8, marginBottom: 4 },
  locationHint: { fontSize: 12, color: colors.text.secondary, marginVertical: 4 },
  errorText: { fontSize: 13, color: colors.danger, marginVertical: 8 },
  listContent: { flex: 1, minHeight: 0 },
  scrollList: { flex: 1, minHeight: 0 },
  list: { paddingBottom: spacing.lg },
});
