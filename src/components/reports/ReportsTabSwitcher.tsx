import { Pressable, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export type ReportsTab = 'submit' | 'feed' | 'my-reports';
type Props = { value: ReportsTab; onChange: (tab: ReportsTab) => void };
const tabs: { value: ReportsTab; label: string }[] = [{ value: 'submit', label: 'Submit' }, { value: 'feed', label: 'Feed' }, { value: 'my-reports', label: 'My Reports' }];

export function ReportsTabSwitcher({ value, onChange }: Props) {
  return <View style={styles.wrap}>{tabs.map((tab) => <Pressable key={tab.value} style={[styles.tab, value === tab.value && styles.active]} onPress={() => onChange(tab.value)}><Text style={[styles.text, value === tab.value && styles.activeText]}>{tab.label}</Text></Pressable>)}</View>;
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', backgroundColor: colors.surface.elevated, borderRadius: radius.md, padding: spacing.xs },
  tab: { flex: 1, alignItems: 'center', borderRadius: radius.sm, paddingVertical: 8 },
  active: { backgroundColor: colors.background.default },
  text: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 20, color: colors.text.secondary },
  activeText: { fontFamily: fontFamily.semibold, color: colors.text.primary },
});
