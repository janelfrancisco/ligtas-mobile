import { SafeAreaView, ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, spacing, typography, fontFamily } from '@/theme';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';

const otpDigits = ['1', '2', '3', '4', '5', '6'];

const maskedPhoneNumber = '+63 912 *** 6789';

export default function OtpVerificationScreen() {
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
          <Text style={styles.title}>Verify OTP</Text>
          <Text style={styles.subtitle}>
            We sent a 6-digit verification code to {maskedPhoneNumber}.
          </Text>

          <View style={styles.otpRow}>
            {otpDigits.map((digit) => (
              <View key={digit} style={styles.otpBox}>
                <Text style={styles.otpText}>{digit}</Text>
              </View>
            ))}
          </View>

          <View style={styles.timerRow}>
            <Text style={styles.timerLabel}>Code expires in </Text>
            <Text style={styles.timerValue}>00:59</Text>
          </View>

          <View style={styles.resendRow}>
            <Text style={styles.helperText}>Didn't receive the code?</Text>
            <TextButton title="Resend Code" onPress={() => {}} style={styles.resendButton} textStyle={styles.resendText} />
          </View>

          <PrimaryButton title="Verify" fullWidth onPress={() => router.push('/success')} style={styles.verifyButton} />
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
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  otpBox: {
    width: 42,
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.background.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpText: {
    ...typography.styles.title,
    color: colors.text.primary,
    fontFamily: fontFamily.semibold,
  },
  timerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  timerLabel: {
    ...typography.styles.caption,
    color: colors.text.secondary,
  },
  timerValue: {
    ...typography.styles.caption,
    color: colors.primary,
    fontFamily: fontFamily.semibold,
    marginLeft: spacing.xs,
  },
  resendRow: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  helperText: {
    ...typography.styles.caption,
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
  resendButton: {
    paddingVertical: 0,
    paddingHorizontal: 0,
    minHeight: 0,
  },
  resendText: {
    ...typography.styles.caption,
    color: colors.primary,
    fontFamily: fontFamily.semibold,
  },
  verifyButton: {
    marginTop: spacing.xs,
  },
});
