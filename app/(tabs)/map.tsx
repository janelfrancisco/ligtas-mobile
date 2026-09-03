import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import MapView, {
  Marker,
  Polygon,
  Polyline,
  UrlTile,
  type LatLng,
} from "react-native-maps";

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
  BALAGTAS_BOUNDARY,
  MASK_OUTER,
  getBalagtasRoadSegmentsPolygon,
} from "@/services/balagtasBoundary";
import {
  BALAGTAS_LIMITS,
  BALAGTAS_REGION,
  clampToBalagtas,
} from "@/services/balagtasLocations";
import { watchEvacuationCenters, watchRoads } from "@/services/mapData";
import { colors, fontFamily, shadows, spacing, typography } from "@/theme";

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function markerCoordinate(
  item: { latitude?: number; longitude?: number },
  index: number,
): LatLng {
  if (typeof item.latitude === "number" && typeof item.longitude === "number") {
    return clampToBalagtas({
      latitude: item.latitude,
      longitude: item.longitude,
    });
  }

  return clampToBalagtas({
    latitude: BALAGTAS_REGION.latitude + ((index % 5) - 2) * 0.006,
    longitude: BALAGTAS_REGION.longitude + (Math.floor(index / 5) - 1) * 0.008,
  });
}

function roadColor(status: Road["status"]) {
  if (status === "PASSABLE") return colors.success;
  if (status === "LIMITED") return colors.warning;
  if (status === "NOT PASSABLE") return colors.danger;
  return colors.primary;
}

function roadSegments(road: Road): LatLng[][] {
  if (!road.path?.length) return [];
  return getBalagtasRoadSegmentsPolygon(road.path);
}

export default function MapTabScreen() {
  const [selectedTab, setSelectedTab] = useState<MapTab>("evacuation-centers");
  const [region, setRegion] = useState(BALAGTAS_REGION);
  const [evacuationCenters, setEvacuationCenters] = useState<
    EvacuationCenter[]
  >([]);
  const [roads, setRoads] = useState<Road[]>([]);
  const [currentLocation, setCurrentLocation] = useState<LatLng | null>(null);
  const [selectedCenter, setSelectedCenter] = useState<EvacuationCenter | null>(
    null,
  );
  const [selectedRoad, setSelectedRoad] = useState<Road | null>(null);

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

  const roadMarkers = useMemo(
    () =>
      roads
        .map((road, index) => ({
          road,
          coordinate: markerCoordinate(road, index),
          segments: roadSegments(road),
        }))
        .filter((item) => item.segments.length > 0),
    [roads],
  );

  const centerMarkers = useMemo(
    () =>
      evacuationCenters.map((center, index) => ({
        center,
        coordinate: markerCoordinate(center, index + 8),
      })),
    [evacuationCenters],
  );

  const clearSelection = () => {
    setSelectedCenter(null);
    setSelectedRoad(null);
  };
  const showCenterDetails = (id: string) =>
    setSelectedCenter(
      evacuationCenters.find((center) => center.id === id) ?? null,
    );
  const showRoadDetails = (id: string) =>
    setSelectedRoad(roads.find((road) => road.id === id) ?? null);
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
          <RoadCard key={road.id} {...road} onPress={setSelectedRoad} />
        ));
  const emptyText =
    selectedTab === "evacuation-centers"
      ? "No evacuation centers found in Firestore."
      : "No road conditions found in Firestore.";

  return (
    <View style={styles.screen}>
      <AppHeader />
      <View
        style={styles.map}
        accessibilityLabel="Live Balagtas map from Firestore records"
      >
        <MapView
          style={StyleSheet.absoluteFill}
          region={region}
          minZoomLevel={13}
          maxZoomLevel={18}
          rotateEnabled={false}
          pitchEnabled={false}
          toolbarEnabled={false}
          onRegionChangeComplete={(nextRegion) => {
            setRegion({
              latitude: clamp(
                nextRegion.latitude,
                BALAGTAS_LIMITS.minLat,
                BALAGTAS_LIMITS.maxLat,
              ),
              longitude: clamp(
                nextRegion.longitude,
                BALAGTAS_LIMITS.minLng,
                BALAGTAS_LIMITS.maxLng,
              ),
              latitudeDelta: clamp(
                nextRegion.latitudeDelta,
                BALAGTAS_LIMITS.minDelta,
                BALAGTAS_LIMITS.maxDelta,
              ),
              longitudeDelta: clamp(
                nextRegion.longitudeDelta,
                BALAGTAS_LIMITS.minDelta,
                BALAGTAS_LIMITS.maxDelta,
              ),
            });
          }}
          showsUserLocation={false}
          showsMyLocationButton
        >
          {/* OpenStreetMap tiles — libre, walang kailangang API key, at ito
              rin ang data source ng ating na-snap na road coordinates, kaya
              tugma ang linya sa mapa. */}
          <UrlTile
            urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            maximumZ={19}
            flipY={false}
          />
          {/* Mask: tinatakpan ang LAHAT maliban sa tunay na hugis ng
              Balagtas. Ang "coordinates" ay isang malaking parisukat na
              sumasakop sa Gitnang Bulacan, at ang "holes" ay ang eksaktong
              polygon ng Balagtas (kaya doon lang "may butas" — makikita
              ang mapa sa loob lang ng hugis na iyon). */}
          <Polygon
            coordinates={MASK_OUTER}
            holes={[BALAGTAS_BOUNDARY]}
            fillColor="rgba(230, 232, 230, 0.94)"
            strokeColor="rgba(37, 99, 235, 0.6)"
            strokeWidth={2}
          />
          {currentLocation ? (
            <Marker
              coordinate={currentLocation}
              title="You are here"
              description="Current device location"
            >
              <View style={styles.currentMarker}>
                <View style={styles.currentMarkerInner} />
              </View>
            </Marker>
          ) : null}
          {selectedTab === "roads"
            ? roadMarkers.flatMap(({ road, segments }) =>
                segments.map((segment, segmentIndex) => (
                  <Polyline
                    key={`${road.id}-${segmentIndex}`}
                    coordinates={segment}
                    strokeColor={roadColor(road.status)}
                    strokeWidth={4}
                    lineCap="round"
                    lineJoin="round"
                    tappable
                    onPress={() => showRoadDetails(road.id)}
                  />
                )),
              )
            : null}
          {selectedTab === "evacuation-centers"
            ? centerMarkers.map(({ center, coordinate }) => (
                <Marker
                  key={center.id}
                  coordinate={coordinate}
                  title={center.name}
                  description={`${center.status} - ${center.occupancy}`}
                  onPress={() => showCenterDetails(center.id)}
                >
                  <View style={styles.evacMarker}>
                    <View style={styles.evacMarkerIcon}>
                      <Ionicons
                        name="home-outline"
                        size={20}
                        color={colors.text.inverse}
                      />
                    </View>
                    <View style={styles.evacMarkerTip} />
                  </View>
                </Marker>
              ))
            : null}
        </MapView>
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
            <Text style={styles.swipeHint}>SWIPE UP FOR UPDATES</Text>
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
  currentMarker: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(59,130,246,0.18)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(59,130,246,0.28)",
    ...shadows.sm,
  },
  currentMarkerInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#2563EB",
    borderWidth: 3,
    borderColor: colors.background.default,
  },
  evacMarker: { width: 40, height: 48, alignItems: "center" },
  evacMarkerTip: {
    width: 15,
    height: 15,
    marginTop: -10,
    backgroundColor: colors.primary,
    transform: [{ rotate: "45deg" }],
    borderRightWidth: 3,
    borderBottomWidth: 3,
    borderColor: colors.background.default,
  },
  evacMarkerIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.background.default,
    ...shadows.md,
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
  listContent: { flex: 1, minHeight: 0 },
  scrollList: { flex: 1, minHeight: 0 },
  list: { paddingBottom: spacing.lg },
});
