import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, spacing, typography } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

type BaseProps = { icon: IconName; label: string; description?: string };

export function SettingLinkRow({ icon, label, description, onPress }: BaseProps & { onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}><SettingCopy icon={icon} label={label} description={description} /><Ionicons name="chevron-forward" size={20} color={colors.text.disabled} /></Pressable>;
}

export function ToggleSettingRow({ icon, label, description, value, onValueChange, disabled = false }: BaseProps & { value: boolean; onValueChange: (value: boolean) => void; disabled?: boolean }) {
  return <View style={styles.row}><SettingCopy icon={icon} label={label} description={description} /><Switch disabled={disabled} value={value} onValueChange={onValueChange} trackColor={{ false: colors.border.muted, true: '#93C5FD' }} thumbColor={value ? colors.primary : colors.background.default} accessibilityLabel={label} /></View>;
}

function SettingCopy({ icon, label, description }: BaseProps) {
  return <View style={styles.copyWrap}><View style={styles.iconWrap}><Ionicons name={icon} size={19} color={colors.primary} /></View><View style={styles.copy}><Text style={styles.label}>{label}</Text>{description ? <Text style={styles.description}>{description}</Text> : null}</View></View>;
}

const styles = StyleSheet.create({
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.sm, gap: spacing.sm },
  pressed: { opacity: 0.72 },
  copyWrap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWrap: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: '#EAF3FF' },
  copy: { flex: 1, minWidth: 0 },
  label: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 15, lineHeight: 21, color: colors.text.primary },
  description: { ...typography.styles.caption, color: colors.text.secondary, marginTop: 2 },
});
