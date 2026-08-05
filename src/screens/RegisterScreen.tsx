import { useState } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, spacing, typography, fontFamily } from '@/theme';
import { InputField } from '@/components/inputs/InputField';
import { PasswordInput } from '@/components/inputs/passwordInput';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';
import { Checkbox } from '@/components/common/Checkbox';

export default function RegisterScreen() {
  const router = useRouter();
  const [isTermsAccepted, setIsTermsAccepted] = useState(false);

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
          <Text style={styles.profileLabel}>CREATE ACCOUNT</Text>

          <View style={styles.fieldGroup}>
            <InputField label="Full Name" placeholder="e.g. Juan Dela Cruz" autoCapitalize="words" />
            <InputField
              label="Barangay"
              placeholder="Select your Barangay"
              containerStyle={styles.inputFieldSpacing}
              rightElement={
                <Ionicons name="chevron-down" size={18} color={colors.text.secondary} />
              }
            />
            <InputField
              label="Mobile Number"
              placeholder="912 345 6789"
              keyboardType="phone-pad"
              leftElement={
                <View style={styles.prefixContainer}>
                  <Text style={styles.prefixText}>+63</Text>
                </View>
              }
              containerStyle={styles.inputFieldSpacing}
            />
            <PasswordInput label="Password" placeholder="••••••••" containerStyle={styles.inputFieldSpacing} />
            <PasswordInput label="Confirm Password" placeholder="••••••••" containerStyle={styles.inputFieldSpacing} />
          </View>

          <PrimaryButton
            title="Create Account"
            fullWidth
            onPress={() => router.push('/otp')}
            style={styles.actionButton}
            textStyle={styles.createButtonText}
            disabled={!isTermsAccepted}
          />

          <View style={styles.termsRow}>
            <Checkbox checked={isTermsAccepted} onToggle={() => setIsTermsAccepted((prev) => !prev)} style={styles.checkbox} />
            <View style={styles.termsTextContainer}>
              <Text style={styles.termsText}>By creating an account, you agree to our</Text>
              <View style={styles.inlineLinkRow}>
                <TextButton title="Terms of Service" onPress={() => router.push('/terms')} style={styles.inlineLinkButton} textStyle={styles.inlineLinkText} />
                <Text style={styles.termsText}> and </Text>
                <TextButton title="Privacy Policy" onPress={() => router.push('/privacy')} style={styles.inlineLinkButton} textStyle={styles.inlineLinkText} />
                <Text style={styles.termsText}>.</Text>
              </View>
            </View>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <TextButton title="Log In" onPress={() => router.replace('/')} />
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
    paddingVertical: spacing.xl,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topSection: {
    alignItems: 'center',
    marginBottom: spacing.xl,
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
    marginBottom: spacing.sm,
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
    marginBottom: spacing.xs,
  },
  heading: {
    ...typography.styles.heading,
    color: colors.text.primary,
    marginBottom: spacing.lg,
  },
  fieldGroup: {
    marginBottom: spacing.lg,
  },
  inputFieldSpacing: {
    marginTop: spacing.md,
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
  actionButton: {
    marginBottom: spacing.md,
  },
  createButtonText: {
    ...typography.styles.button,
    fontSize: 16,
    fontWeight: '700',
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  checkbox: {
    marginTop: 2,
    marginRight: spacing.sm,
  },
  termsTextContainer: {
    flex: 1,
    flexShrink: 1,
    alignItems: 'flex-start',
  },
  inlineLinkRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 2,
  },
  inlineLinkButton: {
    paddingVertical: 0,
    paddingHorizontal: 0,
    minHeight: 0,
    marginRight: 0,
  },
  inlineLinkText: {
    ...typography.styles.caption,
    color: colors.primary,
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  termsText: {
    ...typography.styles.caption,
    color: colors.text.secondary,
    textAlign: 'left',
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
