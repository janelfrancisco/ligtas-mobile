import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import type { MemberAttendance } from '@/services/householdAttendance';
import { colors, fontFamily } from '@/theme';

const time = (value: number | null) => value === null ? 'Time not recorded' : new Date(value).toLocaleString('en-PH', { timeZone: 'Asia/Manila' });

// One independently expandable history per stable household member ID.
export function MemberAttendanceRow({ member, onCheckout, disabled = false }: {
  member: MemberAttendance; onCheckout?: () => void; disabled?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  return <View style={styles.member}>
    <View style={styles.heading}><Text translate={false} style={styles.name}>{member.name}</Text>
      <Text style={[styles.status, member.status === 'Checked In' && styles.active]}>{member.status}</Text></View>
    {member.centerName ? <Text translate={false} style={styles.meta}>{member.centerName}</Text> : null}
    {member.checkedInAt !== null ? <Text style={styles.meta}>Check-in: {time(member.checkedInAt)}</Text> : null}
    {member.checkedOutAt !== null ? <Text style={styles.meta}>Check-out: {time(member.checkedOutAt)}</Text> : null}
    {member.requiresReview ? <Text style={styles.warning}>Attendance needs administrator review.</Text> : null}
    <View style={styles.actions}>
      {member.history.length ? <Pressable accessibilityRole="button" accessibilityLabel={'Attendance history for ' + member.name} accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={styles.button}>
        <Text style={styles.link}>{expanded ? 'Hide attendance history' : 'Attendance history'}</Text></Pressable> : null}
      {onCheckout ? <Pressable accessibilityRole="button" accessibilityLabel={'Check out ' + member.name} disabled={disabled} accessibilityState={{ disabled }} onPress={onCheckout} style={[styles.button, styles.checkout, disabled && { opacity: .5 }]}><Text style={styles.link}>Check out</Text></Pressable> : null}
    </View>
    {expanded ? <View style={styles.history}>{member.history.map(stay => <View key={stay.recordId + ':' + stay.centerId} style={styles.stay}>
      <Text translate={false} style={styles.meta}>{stay.centerName}</Text><Text style={styles.meta}>Check-in: {time(stay.checkedInAt)}</Text>
      <Text style={styles.meta}>{stay.active ? 'Currently checked in' : 'Check-out: ' + time(stay.checkedOutAt)}</Text>
    </View>)}</View> : null}
  </View>;
}
const styles = StyleSheet.create({
  member: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.border.default, gap: 4 },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  name: { flexShrink: 1, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 20, color: colors.text.primary },
  status: { fontSize: 11, lineHeight: 17, color: colors.text.secondary }, active: { color: '#15803D' },
  meta: { fontSize: 12, lineHeight: 19, color: colors.text.secondary }, warning: { fontSize: 12, lineHeight: 19, color: '#92400e' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  button: { minHeight: 40, paddingVertical: 9, justifyContent: 'center' }, checkout: { paddingHorizontal: 12, borderRadius: 6, backgroundColor: '#EFF6FF' },
  link: { fontFamily: fontFamily.medium, fontSize: 12, color: colors.primary },
  history: { borderLeftWidth: 2, borderLeftColor: colors.border.default, paddingLeft: 10, gap: 10 }, stay: { gap: 2 },
});
