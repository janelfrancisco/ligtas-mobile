import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { EvacuationCenterCard, type EvacuationCenter } from '@/components/map/EvacuationCenterCard';
import { MapBottomSheet } from '@/components/map/MapBottomSheet';
import { MapLegend } from '@/components/map/MapLegend';
import { MapSegmentControl, type MapTab } from '@/components/map/MapSegmentControl';
import { RoadCard, type Road } from '@/components/map/RoadCard';
import { AppHeader } from '@/components/layout/AppHeader';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

const evacuationCenters: EvacuationCenter[] = [
  { id: 'san-roque-school', name: 'San Roque National High School', occupancy: '45/100', status: 'OPEN' },
  { id: 'barangay-hall', name: 'Barangay San Isidro Hall', occupancy: '100/100', status: 'FULL' },
  { id: 'covered-court', name: 'Riverside Covered Court', occupancy: '0/80', status: 'CLOSED' },
];
const roads: Road[] = [
  { id: 'mabini-avenue', name: 'Mabini Avenue', description: 'Clear route to town proper', status: 'PASSABLE' },
  { id: 'rizal-street', name: 'Rizal Street', description: 'One lane open due to flooding', status: 'LIMITED' },
  { id: 'riverside-road', name: 'Riverside Road', description: 'Closed because of floodwater', status: 'NOT PASSABLE' },
];

const markers = [
  { id: 'center-1', left: '23%', top: '25%', color: colors.success },
  { id: 'road-1', left: '76%', top: '36%', color: colors.warning },
  { id: 'center-2', left: '62%', top: '50%', color: colors.success },
  { id: 'center-3', left: '46%', top: '62%', color: colors.primary },
  { id: 'road-2', left: '44%', top: '72%', color: colors.danger },
  { id: 'road-3', left: '18%', top: '69%', color: colors.success },
] as const;

export default function MapTabScreen() {
  const [selectedTab, setSelectedTab] = useState<MapTab>('evacuation-centers');
  const visibleItems = selectedTab === 'evacuation-centers'
    ? evacuationCenters.map((center) => <EvacuationCenterCard key={center.id} {...center} />)
    : roads.map((road) => <RoadCard key={road.id} {...road} />);

  return (
    <View style={styles.screen}>
      <AppHeader />
      {/* Replace this visual placeholder with Google Maps while preserving the marker data contract. */}
      <View style={styles.map} accessibilityLabel="Map placeholder for future Google Maps integration">
        <View style={[styles.roadLine, styles.roadOne]} />
        <View style={[styles.roadLine, styles.roadTwo]} />
        <View style={[styles.roadLine, styles.roadThree]} />
        <View style={[styles.roadLine, styles.roadFour]} />
        <View style={[styles.roadLine, styles.roadFive]} />
        {markers.map((marker) => <View key={marker.id} style={[styles.marker, { left: marker.left, top: marker.top, backgroundColor: marker.color }]} />)}
        <MapLegend />
      </View>
      <MapBottomSheet>
        <Text style={styles.swipeHint}>⌃  SWIPE UP FOR UPDATES</Text>
        <MapSegmentControl value={selectedTab} onChange={setSelectedTab} />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
          {visibleItems}
        </ScrollView>
      </MapBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background.default },
  map: { flex: 1, overflow: 'hidden', backgroundColor: '#B7CCCE', position: 'relative' },
  roadLine: { position: 'absolute', height: 2, width: '145%', backgroundColor: 'rgba(255,255,255,0.70)', borderRadius: radius.full },
  roadOne: { top: '25%', left: '-28%', transform: [{ rotate: '57deg' }] },
  roadTwo: { top: '42%', left: '-24%', transform: [{ rotate: '-25deg' }] },
  roadThree: { top: '59%', left: '-15%', transform: [{ rotate: '65deg' }] },
  roadFour: { top: '70%', left: '-25%', transform: [{ rotate: '-15deg' }] },
  roadFive: { top: '44%', left: '-38%', transform: [{ rotate: '90deg' }] },
  marker: { position: 'absolute', width: 13, height: 13, borderRadius: radius.full, borderWidth: 1.5, borderColor: colors.background.default },
  swipeHint: { ...typography.styles.caption, fontFamily: fontFamily.medium, color: colors.text.secondary, textAlign: 'center', fontSize: 9, marginBottom: spacing.xs },
  list: { paddingBottom: spacing.lg },
});
