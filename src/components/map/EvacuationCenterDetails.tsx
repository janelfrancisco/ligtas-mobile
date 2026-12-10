import { LocationText } from '@/components/common/LocationText';
import { mapDirectionsUrl } from '@/services/mapNavigation';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { CapacityIndicator } from '@/components/map/CapacityIndicator';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import type { EvacuationCenter } from '@/components/map/EvacuationCenterCard';
import { StatusBadge } from '@/components/map/StatusBadge';
import { displayedCenterOccupancy } from '@/services/evacuationCenterMetrics';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type EvacuationCenterDetailsProps = { center: EvacuationCenter };

export function EvacuationCenterDetails({ center }: EvacuationCenterDetailsProps) {
  const occupancy = displayedCenterOccupancy(center);
  return (
    <View style={styles.content}>
      <View style={styles.titleRow}>
        <LocationText style={styles.title} value={center.name} />
        <StatusBadge status={center.status} />
      </View>
      <View style={styles.detailBlock}>
        <Text style={styles.meta}>Record ID</Text>
        <Text style={styles.body}>{center.displayId || center.id}</Text>
      </View>
      <View style={styles.detailBlock}>
        <Text style={styles.meta}>Occupancy</Text>
        <Text style={styles.occupancy}>{occupancy.occupied ?? 'Unknown'}/{center.capacity} <Text>{occupancy.needsReview ? 'confirmed' : 'people'}</Text></Text>
      </View>
      <View style={styles.detailBlock}>
        <Text style={styles.meta}>Available Space</Text>
        <Text style={styles.body}>{occupancy.available ?? 'Needs review'}</Text>
      </View>
      {(center.status === 'UNAVAILABLE' || center.status === 'CLOSED') && center.deactivationReason ? <View style={styles.detailBlock}><Text style={styles.meta}>Unavailable reason</Text><Text style={styles.body}>{center.deactivationReason}</Text></View> : null}
      {occupancy.occupied !== null && <CapacityIndicator occupied={occupancy.occupied} capacity={center.capacity} />}
      {center.barangay ? <View style={styles.detailBlock}><Text style={styles.meta}>Barangay</Text><Text style={styles.body}>{center.barangay}</Text></View> : null}
      <View style={styles.detailBlock}>
        <Text style={styles.meta}>About</Text>
        <Text style={styles.body}>{center.description}</Text>
      </View>
      <View style={styles.detailBlock}>
        <Text style={styles.meta}>Address</Text>
        <LocationText style={styles.body} value={center.address} />
      </View>
      {center.facilities?.length ? <View style={styles.detailBlock}><Text style={styles.meta}>Facilities</Text><Text style={styles.body}>{center.facilities.join(', ')}</Text></View> : null}
      {center.contactPerson || center.contactNumber ? <View style={styles.detailBlock}><Text style={styles.meta}>Contact</Text><Text style={styles.body}>{[center.contactPerson, center.contactNumber].filter(Boolean).join(' · ')}</Text></View> : null}
      <Pressable style={styles.button} onPress={() => { void Linking.openURL(mapDirectionsUrl({ ...center, address: center.address })).catch(() => Alert.alert('Unable to open directions', 'Please try again or open your maps app.')); }} accessibilityRole="button">
        <Text style={styles.buttonText}>Get directions</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm },
  title: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 24, lineHeight: 30, flex: 1, color: colors.text.primary },
  detailBlock: { gap: 3 },
  meta: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.secondary },
  occupancy: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.primary },
  body: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.primary },
  button: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 13, marginTop: spacing.xs },
  buttonText: { ...typography.styles.button, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.inverse },
});
