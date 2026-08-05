import { SafeAreaView, ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, spacing, typography, fontFamily } from '@/theme';
import { InputField } from '@/components/inputs/InputField';
import { PasswordInput } from '@/components/inputs/passwordInput';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';
import { Checkbox } from '@/components/common/Checkbox';

export default function LoginScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.topSection}>
          <View style={styles.logoContainer}>
            <Ionicons name="shield-checkmark" size={28} color={colors.text.inverse} />
          </View>
          <Text style={styles.appName}>LIGTAS</Text>
          <View style={styles.logoDivider} />
        </View>

        <View style={styles.card}>
          <Text style={styles.profileLabel}>LOGIN PROFILE</Text>
          <View style={styles.toggleRow}>
            <Pressable style={styles.toggleItem}>
              <Ionicons name="shield-outline" size={18} color={colors.text.secondary} />
              <Text style={styles.toggleText}>Official</Text>
            </Pressable>
            <Pressable style={[styles.toggleItem, styles.toggleActive]}>
              <Ionicons name="person-outline" size={18} color={colors.primary} />
              <Text style={[styles.toggleText, styles.toggleTextActive]}>Resident</Text>
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <InputField
              label="Mobile Number"
              placeholder="912 345 6789"
              keyboardType="phone-pad"
              leftElement={
                <View style={styles.prefixContainer}>
                  <Text style={styles.prefixText}>+63</Text>
                </View>
              }
            />
            <PasswordInput label="Password" placeholder="••••••••" containerStyle={{ marginTop: spacing.md }} />
          </View>

          <View style={styles.inlineRow}>
            <Checkbox label="Remember me" labelStyle={styles.rememberMeText} />
            <TextButton title="Forgot Password?" textStyle={styles.forgotPasswordText} onPress={() => router.push('/forgot-password')} />
          </View>

          <PrimaryButton title="Login" fullWidth onPress={() => router.replace('/(tabs)/home')} style={styles.loginButton} />

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>{"Don't have an account?"}</Text>
            <TextButton title="Create Account" onPress={() => router.push('/register')} />
          </View>
        </View>

        <Text style={styles.versionText}>Version 1.0</Text>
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
    paddingVertical: spacing.xl,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topSection: {
    alignItems: 'center',
    marginBottom: spacing.md,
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
    marginBottom: spacing.xs,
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
  profileLabel: {
    ...typography.styles.caption,
    color: colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginBottom: spacing.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    marginBottom: spacing.lg,
  },
  toggleItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.background.default,
  },
  toggleActive: {
    backgroundColor: '#E4F5FF',
    borderColor: colors.primary,
  },
  toggleText: {
    ...typography.styles.body,
    color: colors.text.secondary,
  },
  toggleTextActive: {
    color: colors.primary,
    fontFamily: fontFamily.semibold,
  },
  fieldGroup: {
    marginBottom: spacing.lg,
  },
  prefixContainer: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: '#F5F9FF',
    borderRadius: radius.md,
  },
  prefixText: {
    ...typography.styles.body,
    color: colors.text.primary,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  rememberMeText: {
    fontSize: 13,
    color: colors.text.secondary,
  },
  forgotPasswordText: {
    fontSize: 12,
    color: colors.primary,
  },
  loginButton: {
    marginBottom: spacing.lg,
  },
  footerRow: {
    alignItems: 'center',
  },
  footerText: {
    ...typography.styles.caption,
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
  versionText: {
    ...typography.styles.caption,
    color: colors.text.secondary,
    marginTop: spacing.lg,
  },
});
