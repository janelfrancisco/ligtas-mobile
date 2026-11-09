import { mapDirectionsUrl } from '@/services/mapNavigation';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { CapacityIndicator } from '@/components/map/CapacityIndicator';
import type { EvacuationCenter } from '@/components/map/EvacuationCenterCard';
import { StatusBadge } from '@/components/map/StatusBadge';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type EvacuationCenterDetailsProps = { center: EvacuationCenter };

export function EvacuationCenterDetails({ center }: EvacuationCenterDetailsProps) {
  return (
    <View style={styles.content}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{center.name}</Text>
        <StatusBadge status={center.status} />
      </View>
      <View style={styles.detailBlock}>
        <Text style={styles.meta}>Record ID</Text>
        <Text style={styles.body}>{center.displayId || center.id}</Text>
      </View>
      <View style={styles.detailBlock}>
        <Text style={styles.meta}>Occupancy</Text>
        <Text style={styles.occupancy}>{center.occupied}/{center.capacity} people</Text>
      </View>
      <CapacityIndicator occupied={center.occupied} capacity={center.capacity} />
      <View style={styles.detailBlock}>
        <Text style={styles.meta}>About</Text>
        <Text style={styles.body}>{center.description}</Text>
      </View>
      <View style={styles.detailBlock}>
        <Text style={styles.meta}>Address</Text>
        <Text style={styles.body}>{center.address}</Text>
      </View>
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
