import { useEffect, useMemo, useState } from 'react';
import { AppState, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { LocalizedTextInput as TextInput } from '@/components/common/LocalizedTextInput';
import { ALERT_DATE_FILTERS, alertDateRange, type AlertDateFilter as DateFilter, type AlertDateRange } from '@/services/alertFeed';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export function AlertDateFilter({ onChange }: { onChange: (range: AlertDateRange) => void }) {
  const [filter, setFilter] = useState<DateFilter>('All Dates');
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    const foreground = AppState.addEventListener('change', state => { if (state === 'active') setNow(Date.now()); });
    return () => { clearInterval(timer); foreground.remove(); };
  }, []);
  const range = useMemo(() => alertDateRange(filter, from, to, now), [filter, from, to, now]);
  useEffect(() => onChange(range), [range, onChange]);
  return <View style={styles.root}>
    <Pressable style={styles.trigger} accessibilityRole="button" accessibilityLabel="Filter alerts by date" accessibilityState={{ expanded: open }} onPress={() => setOpen(true)}>
      <Ionicons name="calendar-outline" size={17} color={colors.primary} />
      <Text style={styles.triggerLabel}>{filter}</Text>
      <Ionicons name="chevron-down" size={15} color={colors.text.secondary} />
    </Pressable>
    {filter === 'Custom Date Range' ? <View style={styles.dates}>
      <View style={styles.field}><Text style={styles.label}>From date</Text><TextInput accessibilityLabel="From date" placeholder="YYYY-MM-DD" value={from} onChangeText={setFrom} maxLength={10} autoCapitalize="none" style={styles.input} /></View>
      <View style={styles.field}><Text style={styles.label}>To date</Text><TextInput accessibilityLabel="To date" placeholder="YYYY-MM-DD" value={to} onChangeText={setTo} maxLength={10} autoCapitalize="none" style={styles.input} /></View>
    </View> : null}
    {range.error ? <Text accessibilityRole="alert" style={styles.error}>{range.error}</Text> : null}
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close date filter">
        <Pressable style={styles.menu} onPress={event => event.stopPropagation()} accessibilityViewIsModal>
          <Text style={styles.heading}>Date filter</Text>
          {ALERT_DATE_FILTERS.map(option => <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: filter === option }} style={styles.option} onPress={() => { setFilter(option); setOpen(false); }}>
            <Text style={styles.optionLabel}>{option}</Text>
            {filter === option ? <Ionicons name="checkmark" size={19} color={colors.primary} /> : null}
          </Pressable>)}
        </Pressable>
      </Pressable>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  root: { marginBottom: spacing.md },
  trigger: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, minHeight: 40, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md, backgroundColor: '#FFF' },
  triggerLabel: { ...typography.styles.caption, fontFamily: fontFamily.medium, color: colors.text.primary },
  dates: { flexDirection: 'row', gap: 12, marginTop: 12 },
  field: { flex: 1, minWidth: 0, gap: 5 },
  label: { ...typography.styles.caption, color: colors.text.secondary },
  input: { fontFamily: fontFamily.regular, fontSize: 13, color: colors.text.primary, padding: 10, minHeight: 42, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md },
  error: { ...typography.styles.caption, color: colors.danger, marginTop: 6 },
  backdrop: { flex: 1, backgroundColor: '#0F172A66', justifyContent: 'center', padding: 24 },
  menu: { width: '100%', maxWidth: 400, alignSelf: 'center', backgroundColor: '#FFF', borderRadius: radius.lg, padding: 16 },
  heading: { ...typography.styles.body, fontFamily: fontFamily.semibold, color: colors.text.primary, marginBottom: 8 },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 48, paddingHorizontal: 8 },
  optionLabel: { ...typography.styles.body, color: colors.text.primary },
});
