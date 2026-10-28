import * as Location from "expo-location";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import type { LatLng } from 'react-native-maps';
import { BalagtasStreetMap } from '@/components/map/BalagtasStreetMap';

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
import {
  getBalagtasRoadSegmentsPolygon,
} from "@/services/balagtasBoundary";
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
  const [roads, setRoads] = useState<Road[]>([]);
  const [currentLocation, setCurrentLocation] = useState<LatLng | null>(null);
  const [selectedCenter, setSelectedCenter] = useState<EvacuationCenter | null>(
    null,
  );
  const [selectedRoadId, setSelectedRoadId] = useState<string | null>(null);
  const selectedRoad = roads.find(road => road.id === selectedRoadId) ?? null;

  useEffect(() => {
    const unsubscribeCenters = watchEvacuationCenters(setEvacuationCenters);
    const unsubscribeRoads = watchRoads(setRoads);
    return () => {
      unsubscribeCenters();
      unsubscribeRoads();
    };
  }, []);

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;

    async function startLocationUpdates() {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") return;

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setCurrentLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 10 },
        (nextLocation) => {
          setCurrentLocation({
            latitude: nextLocation.coords.latitude,
            longitude: nextLocation.coords.longitude,
          });
        },
      );
    }

    startLocationUpdates().catch(() => undefined);

    return () => {
      subscription?.remove();
    };
  }, []);

  const mapData = useMemo(() => ({
    centers: evacuationCenters,
    roads: roads.map(road => ({id:road.id,name:road.name,status:road.status,description:road.description,affectedEnd:road.affectedEnd,latitude:road.latitude,longitude:road.longitude,segments:roadSegments(road)})),
    currentLocation, tab:selectedTab,
  }), [evacuationCenters,roads,currentLocation,selectedTab]);

  const clearSelection = () => {
    setSelectedCenter(null);
    setSelectedRoadId(null);
  };
  const showCenterDetails = (id: string) => {
    setSelectedRoadId(null);
    setSelectedCenter(evacuationCenters.find(center => center.id === id) ?? null);
  };
  const showRoadDetails = (id: string) => {
    setSelectedCenter(null);
    setSelectedRoadId(id);
  };
  const visibleItems =
    selectedTab === "evacuation-centers"
      ? evacuationCenters.map((center) => (
          <EvacuationCenterCard
            key={center.id}
            {...center}
            onPress={setSelectedCenter}
          />
        ))
      : roads.map((road) => (
          <RoadCard key={road.id} {...road} onPress={road => showRoadDetails(road.id)} />
        ));
  const emptyText =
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
        <BalagtasStreetMap data={mapData} selectedCenterId={selectedCenter?.id} selectedRoadId={selectedRoad?.id} onCenter={showCenterDetails} onRoad={showRoadDetails} />
        <MapLegend />
      </View>
      <MapBottomSheet
        collapsedHeight={64}
        handleContent={<Text style={styles.swipeHint}>SWIPE UP FOR UPDATES</Text>}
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
            <MapSegmentControl value={selectedTab} onChange={setSelectedTab} />
            <ScrollView
              style={styles.scrollList}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.list}
            >
              {visibleItems.length > 0 ? (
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
  },
  emptyText: {
    ...typography.styles.body,
    color: colors.text.secondary,
    textAlign: "center",
    paddingVertical: spacing.lg,
  },
  listContent: { flex: 1, minHeight: 0 },
  scrollList: { flex: 1, minHeight: 0 },
  list: { paddingBottom: spacing.lg },
});
