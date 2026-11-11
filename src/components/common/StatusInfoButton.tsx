import { Ionicons } from '@expo/vector-icons';
import { Alert, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useLanguage } from '@/contexts/LanguageContext';
import { colors } from '@/theme';

type Props = {
  label: string;
  message: string;
  icon?: keyof typeof Ionicons.glyphMap;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export function StatusInfoButton({ label, message, icon = 'cloud-offline-outline', color = colors.primary, style }: Props) {
  const { t } = useLanguage();
  return <Pressable accessibilityRole="button" accessibilityLabel={t(label)} accessibilityHint={t(message)}
    onPress={() => Alert.alert(t(label), t(message), [{ text: t('OK') }])} style={[styles.button, style]}>
    <Ionicons name={icon} size={20} color={color} />
  </Pressable>;
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
