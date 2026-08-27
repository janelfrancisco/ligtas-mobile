import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EvacuationCenterCard, type EvacuationCenter } from '@/components/map/EvacuationCenterCard';
import { EvacuationCenterDetails } from '@/components/map/EvacuationCenterDetails';
import { MapBottomSheet } from '@/components/map/MapBottomSheet';
import { MapDetailBottomSheet } from '@/components/map/MapDetailBottomSheet';
import { MapLegend } from '@/components/map/MapLegend';
import { MapSegmentControl, type MapTab } from '@/components/map/MapSegmentControl';
import { evacuationCenterColor, roadStatusColors } from '@/components/map/mapStatusColors';
import { RoadCard, type Road } from '@/components/map/RoadCard';
import { RoadDetails } from '@/components/map/RoadDetails';
import { AppHeader } from '@/components/layout/AppHeader';
import { colors, fontFamily, radius, shadows, spacing, typography } from '@/theme';

const evacuationCenters: EvacuationCenter[] = [
  { id: 'san-roque-school', name: 'San Roque National High School', occupancy: '45/100', status: 'OPEN', occupied: 45, capacity: 100, description: 'A pet-friendly evacuation site with medical volunteers and meal support.', address: 'Purok 4, Barangay San Roque' },
  { id: 'barangay-hall', name: 'Barangay San Isidro Hall', occupancy: '100/100', status: 'FULL', occupied: 100, capacity: 100, description: 'The center has reached its current safe capacity.', address: 'Barangay San Isidro, Municipal Road' },
  { id: 'covered-court', name: 'Riverside Covered Court', occupancy: '0/80', status: 'CLOSED', occupied: 0, capacity: 80, description: 'Temporarily closed while the facility is being prepared.', address: 'Riverside Drive, Barangay Riverside' },
];

const roads: Road[] = [
  { id: 'mabini-avenue', name: 'Mabini Avenue', description: 'Clear route to town proper', status: 'PASSABLE', lastUpdated: 'Today, 10:20 AM', location: 'Mabini Avenue, Barangay Centro' },
  { id: 'rizal-street', name: 'Rizal Street', description: 'One lane open due to flooding', status: 'LIMITED', reason: 'Shallow flooding near the public market', lastUpdated: 'Today, 10:05 AM', location: 'Rizal Street, Barangay Centro' },
  { id: 'riverside-road', name: 'Riverside Road', description: 'Closed because of floodwater', status: 'NOT PASSABLE', reason: 'Floodwater is above safe vehicle level', lastUpdated: 'Today, 9:45 AM', location: 'Riverside Road, Barangay Riverside' },
  { id: 'floodway-access', name: 'Floodway Access Road', description: 'Closed due to a submerged section near the floodway', status: 'NOT PASSABLE', reason: 'Road is submerged and awaiting assessment', lastUpdated: 'Today, 9:30 AM', location: 'Floodway Access, Barangay Riverside' },
];

// These path fragments mirror the shape of future Google Maps polylines. Each route points to one road record.
const roadPaths = [
  { roadId: 'mabini-avenue', color: roadStatusColors.PASSABLE, segments: [{ left: '7%', top: '28%', width: 96, rotate: '51deg' }, { left: '28%', top: '43%', width: 80, rotate: '48deg' }] },
  { roadId: 'rizal-street', color: roadStatusColors.LIMITED, segments: [{ left: '55%', top: '34%', width: 88, rotate: '-25deg' }, { left: '71%', top: '27%', width: 58, rotate: '-7deg' }] },
  { roadId: 'riverside-road', color: roadStatusColors['NOT PASSABLE'], segments: [{ left: '28%', top: '67%', width: 90, rotate: '-31deg' }, { left: '47%', top: '59%', width: 74, rotate: '-45deg' }] },
  { roadId: 'floodway-access', color: roadStatusColors['NOT PASSABLE'], segments: [{ left: '9%', top: '77%', width: 82, rotate: '-4deg' }, { left: '29%', top: '76%', width: 66, rotate: '25deg' }] },
] as const;

const centerPins = [
  { id: 'san-roque-school', left: '22%', top: '23%' },
  { id: 'barangay-hall', left: '62%', top: '48%' },
  { id: 'covered-court', left: '45%', top: '61%' },
] as const;

export default function MapTabScreen() {
  const [selectedTab, setSelectedTab] = useState<MapTab>('evacuation-centers');
  const [selectedCenter, setSelectedCenter] = useState<EvacuationCenter | null>(null);
  const [selectedRoad, setSelectedRoad] = useState<Road | null>(null);
  const clearSelection = () => { setSelectedCenter(null); setSelectedRoad(null); };
  const showCenterDetails = (id: string) => setSelectedCenter(evacuationCenters.find((center) => center.id === id) ?? null);
  const showRoadDetails = (id: string) => setSelectedRoad(roads.find((road) => road.id === id) ?? null);
  const visibleItems = selectedTab === 'evacuation-centers'
    ? evacuationCenters.map((center) => <EvacuationCenterCard key={center.id} {...center} onPress={setSelectedCenter} />)
    : roads.map((road) => <RoadCard key={road.id} {...road} onPress={setSelectedRoad} />);

  return (
    <View style={styles.screen}>
      <AppHeader />
      {/* Replace the mock path fragments and pins with Google Maps polylines and markers later. */}
      <View style={styles.map} accessibilityLabel="Map placeholder for future Google Maps integration">
        <View style={[styles.baseRoad, styles.baseRoadOne]} />
        <View style={[styles.baseRoad, styles.baseRoadTwo]} />
        <View style={[styles.baseRoad, styles.baseRoadThree]} />
        <View style={[styles.baseRoad, styles.baseRoadFour]} />
        {roadPaths.flatMap((path) => path.segments.map((segment, index) => (
          <Pressable
            key={`${path.roadId}-${index}`}
            accessibilityRole="button"
            accessibilityLabel={`Open ${roads.find((road) => road.id === path.roadId)?.name ?? 'road'} details`}
            hitSlop={8}
            style={[styles.roadSegment, { left: segment.left, top: segment.top, width: segment.width, backgroundColor: path.color, transform: [{ rotate: segment.rotate }] }]}
            onPress={() => showRoadDetails(path.roadId)}
          />
        )))}
        {centerPins.map((pin) => (
          <Pressable key={pin.id} style={[styles.centerPin, { left: pin.left, top: pin.top }]} onPress={() => showCenterDetails(pin.id)} accessibilityRole="button" accessibilityLabel="Open evacuation center details">
            <View style={styles.pinBody}><Ionicons name="home" size={13} color={colors.text.inverse} /></View>
            <View style={styles.pinTip} />
          </Pressable>
        ))}
        <View style={styles.userLocation} accessible accessibilityLabel="Your location"><View style={styles.userLocationInner} /></View>
        <View style={styles.floodReport} accessible accessibilityLabel="Future flood report marker"><Text style={styles.reportText}>!</Text></View>
        <MapLegend />
      </View>
      <MapBottomSheet isDetail={Boolean(selectedCenter || selectedRoad)} onSwipeDown={selectedCenter || selectedRoad ? clearSelection : undefined}>
        {selectedCenter || selectedRoad ? (
          <MapDetailBottomSheet onBackToList={clearSelection}>
            {selectedCenter ? <EvacuationCenterDetails center={selectedCenter} /> : null}
            {selectedRoad ? <RoadDetails road={selectedRoad} /> : null}
          </MapDetailBottomSheet>
        ) : (
          <View style={styles.listContent}>
            <Text style={styles.swipeHint}>SWIPE UP FOR UPDATES</Text>
            <MapSegmentControl value={selectedTab} onChange={setSelectedTab} />
            <ScrollView style={styles.scrollList} showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
              {visibleItems}
            </ScrollView>
          </View>
        )}
      </MapBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background.default },
  map: { flex: 1, overflow: 'hidden', backgroundColor: '#B7CCCE', position: 'relative' },
  baseRoad: { position: 'absolute', height: 2, width: '145%', backgroundColor: 'rgba(255,255,255,0.65)', borderRadius: radius.full },
  baseRoadOne: { top: '25%', left: '-28%', transform: [{ rotate: '57deg' }] },
  baseRoadTwo: { top: '42%', left: '-24%', transform: [{ rotate: '-25deg' }] },
  baseRoadThree: { top: '59%', left: '-15%', transform: [{ rotate: '65deg' }] },
  baseRoadFour: { top: '70%', left: '-25%', transform: [{ rotate: '-15deg' }] },
  roadSegment: { position: 'absolute', height: 7, borderRadius: radius.full, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.8)' },
  centerPin: { position: 'absolute', alignItems: 'center', width: 30, height: 38, marginLeft: -15, marginTop: -10 },
  pinBody: { width: 28, height: 28, borderRadius: radius.full, backgroundColor: evacuationCenterColor, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.background.default, ...shadows.sm },
  pinTip: { width: 10, height: 10, backgroundColor: evacuationCenterColor, transform: [{ rotate: '45deg' }], marginTop: -7, borderRightWidth: 2, borderBottomWidth: 2, borderColor: colors.background.default },
  userLocation: { position: 'absolute', left: '50%', top: '42%', width: 22, height: 22, marginLeft: -11, marginTop: -11, borderRadius: radius.full, backgroundColor: 'rgba(37,99,235,0.25)', alignItems: 'center', justifyContent: 'center' },
  userLocationInner: { width: 12, height: 12, borderRadius: radius.full, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.background.default },
  floodReport: { position: 'absolute', left: '78%', top: '68%', width: 22, height: 22, borderRadius: radius.full, backgroundColor: colors.info, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.background.default },
  reportText: { ...typography.styles.caption, fontFamily: fontFamily.bold, color: colors.text.inverse },
  swipeHint: { ...typography.styles.caption, fontFamily: fontFamily.medium, color: colors.text.secondary, textAlign: 'center', fontSize: 13, lineHeight: 18, marginBottom: spacing.xs },
  listContent: { flex: 1, minHeight: 0 },
  scrollList: { flex: 1, minHeight: 0 },
  list: { paddingBottom: spacing.lg },
});
