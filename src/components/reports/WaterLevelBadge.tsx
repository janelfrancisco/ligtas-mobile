import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, radius } from '@/theme';

export function WaterLevelBadge({ level }: { level?: string }) {
  if (!level) return null;
  return <View style={s.badge}><Ionicons name="water-outline" size={14} color={colors.primary} /><Text style={s.text}><Text>Water Level</Text>: {level}</Text></View>;
}
const s = StyleSheet.create({
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%', borderRadius: radius.md, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: '#EFF6FF', marginTop: 8 },
  text: { flexShrink: 1, fontFamily: fontFamily.medium, fontSize: 11, lineHeight: 16, color: colors.primary },
});
