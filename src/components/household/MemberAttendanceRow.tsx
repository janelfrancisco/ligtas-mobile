import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import type { MemberAttendance } from '@/services/householdAttendance';
import { colors, fontFamily, radius, spacing } from '@/theme';

const time = (value: number | null) => value === null ? 'Time not recorded' : new Date(value).toLocaleString('en-PH', { timeZone: 'Asia/Manila' });

// One independently expandable history per stable household member ID.
export function MemberAttendanceRow({ member, onCheckout, disabled = false }: {
  member: MemberAttendance; onCheckout?: () => void; disabled?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  return <View style={styles.member}>
    <View style={styles.heading}><Text translate={false} style={styles.name}>{member.name}</Text>
      <Text style={[styles.status, member.status === 'Checked In' && styles.active]}>{member.status}</Text></View>
    {member.centerName && member.status !== 'Not Checked In' ? <Text translate={false} style={styles.meta}>{member.status === 'Checked In' ? 'Current center: ' : 'Previous center: '}{member.centerName}</Text> : null}
    {member.checkedInAt !== null ? <Text style={styles.meta}>Check-in: {time(member.checkedInAt)}</Text> : null}
    {member.checkedOutAt !== null ? <Text style={styles.meta}>Check-out: {time(member.checkedOutAt)}</Text> : null}
    {member.requiresReview ? <Text style={styles.warning}>Attendance needs administrator review.</Text> : null}
    {member.history.length > 0 || onCheckout ? <View style={styles.actions}>
      {member.history.length ? <Pressable accessibilityRole="button" accessibilityLabel={'Attendance history for ' + member.name} accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={styles.button}>
        <Text style={styles.link}>{expanded ? 'Hide attendance history' : 'Attendance history'}</Text></Pressable> : null}
      {onCheckout ? <Pressable accessibilityRole="button" accessibilityLabel={'Check out ' + member.name} disabled={disabled} accessibilityState={{ disabled }} onPress={onCheckout} style={[styles.button, styles.checkout, disabled && styles.disabled]}><Text style={styles.link}>Check out</Text></Pressable> : null}
    </View> : null}
    {expanded ? <View style={styles.history}>{member.history.map(stay => <View key={stay.recordId + ':' + stay.centerId} style={styles.stay}>
      <Text translate={false} style={styles.meta}>{stay.centerName}</Text><Text style={styles.meta}>Check-in: {time(stay.checkedInAt)}</Text>
      <Text style={styles.meta}>{stay.active ? 'Currently checked in' : 'Check-out: ' + time(stay.checkedOutAt)}</Text>
    </View>)}</View> : null}
  </View>;
}
const styles = StyleSheet.create({
  member: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border.default, gap: spacing.xs },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  name: { flexShrink: 1, fontFamily: fontFamily.semibold, fontSize: 14, lineHeight: 20, color: colors.text.primary },
  status: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 17, color: colors.text.secondary, backgroundColor: colors.neutral[100],
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full },
  active: { color: '#15803D', backgroundColor: '#DCFCE7' },
  meta: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 19, color: colors.text.secondary },
  warning: { fontSize: 12, lineHeight: 19, color: '#92400e' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  button: { minHeight: 44, paddingVertical: 8, justifyContent: 'center' },
  checkout: { paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: '#EFF6FF' },
  disabled: { opacity: 0.5 },
  link: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 19, color: colors.primary },
  history: { borderLeftWidth: 2, borderLeftColor: colors.border.default, paddingLeft: 10, gap: spacing.sm },
  stay: { gap: 2 },
});
