import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, radius } from '@/theme';

export function OfficialReportBadge({ official }: { official?: boolean }) {
  if (!official) return null;
  return <View style={styles.badge} accessibilityLabel="Reported by a barangay official"><Ionicons name="shield-checkmark-outline" size={13} color={colors.primary} /><Text style={styles.text}>Official</Text></View>;
}
const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: '#EAF3FF' },
  text: { fontFamily: fontFamily.semibold, fontSize: 11, lineHeight: 15, color: colors.primary },
});
