import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type UploadPhotoCardProps = {
  photoUri?: string | null;
  onPress: () => void;
};

export function UploadPhotoCard({ photoUri, onPress }: UploadPhotoCardProps) {
  return (
    <Pressable style={[styles.card, photoUri && styles.cardWithPhoto]} onPress={onPress}>
      {photoUri ? (
        <>
          <Image source={{ uri: photoUri }} style={styles.preview} resizeMode="cover" />
          <View style={styles.changeBadge}>
            <Ionicons name="camera-outline" size={15} color={colors.text.inverse} />
            <Text style={styles.changeText}>Change photo</Text>
          </View>
        </>
      ) : (
        <>
          <View style={styles.icon}><Ionicons name="camera-outline" size={22} color={colors.primary} /></View>
          <Text style={styles.title}>Tap to upload photo</Text>
          <Text style={styles.help}>JPG, PNG up to 5 MB</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { height: 110, borderWidth: 1, borderStyle: 'dashed', borderColor: '#94A3B8', borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cardWithPhoto: { borderStyle: 'solid', borderColor: colors.primary },
  preview: { width: '100%', height: '100%' },
  changeBadge: { position: 'absolute', right: spacing.sm, bottom: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(15,23,42,0.78)', borderRadius: radius.full, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  changeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 12, color: colors.text.inverse },
  icon: { width: 38, height: 38, borderRadius: radius.full, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  title: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 19, color: colors.text.primary },
  help: { ...typography.styles.caption, fontSize: 12, lineHeight: 17, color: colors.text.secondary, marginTop: 2 },
});
