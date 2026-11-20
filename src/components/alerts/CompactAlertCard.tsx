import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, radius } from '@/theme';

type Props = {
  title: string; description: string; category: string; timestamp: string;
  source?: string; badge?: string; unread?: boolean; expired?: boolean;
  tone?: 'critical' | 'warning' | 'info'; onPress: () => void;
  style?: StyleProp<ViewStyle>;
};
const tones = {
  critical: { color: '#B4535A', background: '#FFF1F2', border: '#F2D5D9', iconBackground: '#FBE0E4', icon: 'alert-circle-outline' },
  warning: { color: '#9A652D', background: '#FFF8EB', border: '#EFDFC1', iconBackground: '#FBECCE', icon: 'warning-outline' },
  info: { color: '#416AA3', background: '#EFF6FF', border: '#D3E1F4', iconBackground: '#DDEAFB', icon: 'information-circle-outline' },
} as const;

export function CompactAlertCard({ title, description, category, timestamp, source, badge, unread, expired = false, tone = 'info', onPress, style }: Props) {
  const appearance = tones[tone];
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint="Open full alert details" onPress={onPress}
    style={({ pressed }) => [s.card, { backgroundColor: expired ? '#F8FAFC' : appearance.background, borderColor: expired ? '#E2E8F0' : appearance.border }, style, pressed && s.pressed]}>
    <View style={[s.icon, { backgroundColor: appearance.iconBackground }]}><Ionicons name={appearance.icon} size={21} color={appearance.color} /></View>
    <View style={s.copy}>
      <View style={s.categoryRow}><View style={[s.categoryBadge, { backgroundColor: appearance.iconBackground }]}><Text numberOfLines={1} style={[s.category, { color: appearance.color }]}>{category}</Text></View>{expired ? <View style={s.expiredBadge}><Text style={s.expiredLabel}>Expired</Text></View> : null}{unread ? <View style={s.unreadSlot}><View style={s.unreadDot} /></View> : null}</View>
      <Text numberOfLines={2} ellipsizeMode="tail" style={s.title}>{title}</Text>
      <Text numberOfLines={2} ellipsizeMode="tail" style={s.description}>{description.replace(/\s+/g, ' ').trim()}</Text>
      <Text numberOfLines={1} style={s.meta}>{[badge, source, timestamp].filter(Boolean).join(' · ')}</Text>
    </View>
    <Ionicons name="chevron-forward" size={16} color={colors.text.disabled} style={s.chevron} />
  </Pressable>;
}
const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border.default, backgroundColor: colors.surface.default, marginBottom: 10 },
  icon: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  categoryRow: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 6 },
  categoryBadge: { flexShrink: 1, borderRadius: radius.full, paddingHorizontal: 7, paddingVertical: 3 },
  category: { flexShrink: 1, fontFamily: fontFamily.medium, fontSize: 10, lineHeight: 15 },
  expiredBadge: { borderRadius: radius.full, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: '#E5E7EB' },
  expiredLabel: { fontFamily: fontFamily.medium, fontSize: 10, lineHeight: 15, color: '#4B5563' },
  unreadSlot: { width: 8, height: 21, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  unreadDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  title: { fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 20, color: colors.text.primary, marginTop: 2 },
  description: { fontFamily: fontFamily.regular, fontSize: 12, lineHeight: 18, color: colors.text.secondary, marginTop: 3 },
  meta: { fontFamily: fontFamily.regular, fontSize: 10, lineHeight: 16, color: colors.text.disabled, marginTop: 6 },
  chevron: { alignSelf: 'center' }, pressed: { opacity: 0.75 },
});
