import { Ionicons } from '@expo/vector-icons';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { BaseCard } from '@/components/cards/BaseCard';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { colors, fontFamily, spacing, typography } from '@/theme';

const profileDetails = [
  { icon: 'call-outline' as const, label: 'Mobile Number', value: '0917 123 4567' },
  { icon: 'mail-outline' as const, label: 'Email', value: 'resident@ligtas.ph' },
  { icon: 'location-outline' as const, label: 'Address', value: 'Barangay San Roque, Balagtas, Bulacan' },
];

export function ProfileScreen() {
  return (
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor="#F8FAFC">
      <Text style={styles.title}>Profile</Text>
      <BaseCard style={styles.profileCard} backgroundColor={colors.background.elevated}>
        <View style={styles.avatar}><Ionicons name="person" size={40} color={colors.primary} /></View>
        <Text style={styles.name}>Juan Dela Cruz</Text>
        <Text style={styles.role}>Resident</Text>
        <Pressable style={styles.editButton} onPress={() => Alert.alert('Edit Profile', 'Profile editing will be available in a future update.')} accessibilityLabel="Edit Profile">
          <Ionicons name="pencil-outline" size={17} color={colors.primary} />
          <Text style={styles.editText}>Edit Profile</Text>
        </Pressable>
      </BaseCard>
      <Text style={styles.sectionTitle}>Personal Information</Text>
      <BaseCard style={styles.detailsCard} backgroundColor={colors.background.elevated}>
        {profileDetails.map((detail, index) => (
          <View key={detail.label} style={[styles.detailRow, index > 0 && styles.detailBorder]}>
            <View style={styles.detailIcon}><Ionicons name={detail.icon} size={20} color={colors.primary} /></View>
            <View style={styles.detailCopy}><Text style={styles.detailLabel}>{detail.label}</Text><Text style={styles.detailValue}>{detail.value}</Text></View>
          </View>
        ))}
      </BaseCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 24, paddingTop: spacing.md, paddingBottom: spacing.xl },
  title: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 22, lineHeight: 29, color: colors.text.primary, marginBottom: spacing.md },
  profileCard: { alignItems: 'center', paddingVertical: 24 },
  avatar: { width: 88, height: 88, borderRadius: 44, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  name: { ...typography.styles.body, fontFamily: fontFamily.bold, fontSize: 20, lineHeight: 27, color: colors.text.primary },
  role: { ...typography.styles.body, fontSize: 14, lineHeight: 20, color: colors.text.secondary, marginTop: 3 },
  editButton: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 18, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: '#EAF3FF' },
  editText: { ...typography.styles.button, fontSize: 14, lineHeight: 20, color: colors.primary },
  sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary, marginTop: 24, marginBottom: 10 },
  detailsCard: { paddingVertical: 4 },
  detailRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15 },
  detailBorder: { borderTopWidth: 1, borderTopColor: colors.border.default },
  detailIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#EAF3FF', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  detailCopy: { flex: 1 },
  detailLabel: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18, color: colors.text.secondary },
  detailValue: { ...typography.styles.body, fontSize: 15, lineHeight: 21, color: colors.text.primary, marginTop: 2 },
});
