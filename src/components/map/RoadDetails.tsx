import { LocationText } from '@/components/common/LocationText';
import { mapDirectionsUrl } from '@/services/mapNavigation';
import { Alert, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Road } from '@/components/map/RoadCard';
import { StatusBadge } from '@/components/map/StatusBadge';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type RoadDetailsProps = { road: Road };

export function RoadDetails({ road }: RoadDetailsProps) {
  return (
    <View style={styles.content}>
      <View style={styles.titleRow}>
        <LocationText style={styles.title} value={road.name} />
        <StatusBadge status={road.status} />
      </View>
      <Detail label="Current condition" value={road.description} />
      {road.reportId ? <Detail label="Report ID" value={road.reportId} /> : null}
      {road.reporter ? <Detail label="Reporter" value={road.reporter} /> : null}
      {road.barangay ? <Detail label="Barangay" value={road.barangay} /> : null}
      {road.severity ? <Detail label="Flood severity" value={road.severity} /> : null}
      {road.reviewStatus ? <Detail label="Report status" value={road.reviewStatus} /> : null}
      {road.status === 'FLOODED' && road.reportedAt ? <Detail label="Submitted" value={road.reportedAt} /> : null}
      {road.photos?.map(uri => <Image key={uri} source={{uri}} accessibilityLabel="Report evidence" style={{width:'100%',height:180}} resizeMode="contain" />)}
      {road.reason ? <Detail label="Reason" value={road.reason} /> : null}
      <Detail label="Last updated" value={road.lastUpdated} />
      <View style={styles.detailBlock}><Text style={styles.meta}>Location</Text><LocationText style={styles.body} value={road.location} /></View>
      <Pressable style={styles.button} onPress={() => { void Linking.openURL(mapDirectionsUrl({ ...road, address: road.location })).catch(() => Alert.alert('Unable to open directions', 'Please try again or open your maps app.')); }} accessibilityRole="button">
        <Text style={styles.buttonText}>Get directions</Text>
      </Pressable>
    </View>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <View style={styles.detailBlock}><Text style={styles.meta}>{label}</Text><Text style={styles.body}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm },
  title: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 24, lineHeight: 30, flex: 1, color: colors.text.primary },
  detailBlock: { gap: 3 },
  meta: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.secondary },
  body: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.primary },
  button: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 13, marginTop: spacing.xs },
  buttonText: { ...typography.styles.button, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.inverse },
});
