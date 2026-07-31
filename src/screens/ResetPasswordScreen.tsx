import { SafeAreaView, ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, spacing, typography, fontFamily } from '@/theme';
import { PasswordInput } from '@/components/inputs/passwordInput';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';

export default function ResetPasswordScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
          </Pressable>
        </View>

        <View style={styles.topSection}>
          <View style={styles.logoContainer}>
            <Ionicons name="shield-checkmark" size={28} color={colors.text.inverse} />
          </View>
          <Text style={styles.appName}>LIGTAS</Text>
          <View style={styles.logoDivider} />
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Reset Password</Text>
          <Text style={styles.subtitle}>Create a new password for your account.</Text>

          <View style={styles.fieldGroup}>
            <PasswordInput label="New Password" placeholder="••••••••" />
            <PasswordInput label="Confirm Password" placeholder="••••••••" containerStyle={styles.inputSpacing} />
          </View>

          <PrimaryButton title="Reset Password" fullWidth onPress={() => router.push('/success')} style={styles.actionButton} />

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Remember your password?</Text>
            <TextButton title="Back to Login" onPress={() => router.replace('/')} />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#E7F1FB',
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: 0,
    paddingBottom: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRow: {
    width: '100%',
    alignItems: 'flex-start',
    marginBottom: 0,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    backgroundColor: '#F3F7FF',
    borderWidth: 1,
    borderColor: '#D9E7FF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.text.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  topSection: {
    alignItems: 'center',
    marginBottom: spacing.lg,
    width: '100%',
  },
  logoContainer: {
    width: 76,
    height: 76,
    borderRadius: radius.xl,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 6,
  },
  appName: {
    ...typography.styles.title,
    color: colors.text.primary,
    fontFamily: fontFamily.extraBold,
    fontSize: 45,
    lineHeight: 38,
    letterSpacing: 1.5,
    marginBottom: spacing.sm,
  },
  logoDivider: {
    width: 60,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    marginBottom: 0,
  },
  card: {
    width: '100%',
    backgroundColor: '#FBFCFF',
    borderRadius: 32,
    padding: spacing.xl,
    shadowColor: colors.text.inverse,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 32,
    elevation: 16,
  },
  title: {
    ...typography.styles.title,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.styles.body,
    color: colors.text.secondary,
    marginBottom: spacing.lg,
  },
  fieldGroup: {
    marginBottom: spacing.lg,
  },
  inputSpacing: {
    marginTop: spacing.md,
  },
  actionButton: {
    marginBottom: spacing.lg,
  },
  footerRow: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerText: {
    ...typography.styles.caption,
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
});
