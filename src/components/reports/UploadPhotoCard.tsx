import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export function UploadPhotoCard() {
  return <Pressable style={styles.card} onPress={() => {}}><View style={styles.icon}><Ionicons name="camera-outline" size={22} color={colors.primary} /></View><Text style={styles.title}>Tap to upload photo</Text><Text style={styles.help}>JPG, PNG up to 5 MB</Text></Pressable>;
}

const styles = StyleSheet.create({
  card: { height: 110, borderWidth: 1, borderStyle: 'dashed', borderColor: '#94A3B8', borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 38, height: 38, borderRadius: radius.full, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  title: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 19, color: colors.text.primary },
  help: { ...typography.styles.caption, fontSize: 12, lineHeight: 17, color: colors.text.secondary, marginTop: 2 },
});
