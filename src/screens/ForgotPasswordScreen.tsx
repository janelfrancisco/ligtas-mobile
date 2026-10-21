import { useState } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, spacing, typography, fontFamily } from '@/theme';
import { InputField } from '@/components/inputs/InputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { sendResetLink } from '@/services/api';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [account, setAccount] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (loading) return;
    setMessage('');
    setError('');

    if (!account.trim()) {
      setError('Enter your email or mobile number.');
      return;
    }

    setLoading(true);
    try {
      await sendResetLink(account);
      setMessage('If an account uses this email, a password reset link will arrive in its inbox.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset link.');
    } finally {
      setLoading(false);
    }
  };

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
          <Text style={styles.title}>Forgot Password</Text>
          <Text style={styles.subtitle}>Enter your registered email address to receive a reset link.</Text>

          <View style={styles.fieldGroup}>
            <InputField style={{ fontSize: 14, lineHeight: 21 }}
              label="Email"
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={account}
              onChangeText={setAccount}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {message ? <Text style={styles.message}>{message}</Text> : null}
          </View>

          <PrimaryButton title={loading ? 'Sending...' : 'Send Reset Link'} fullWidth onPress={submit} disabled={loading} style={styles.actionButton} />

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
    fontSize: 40,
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
    marginTop: 0,
  },
  title: {
    ...typography.styles.title, fontSize: 22, lineHeight: 30,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.styles.body, fontSize: 14, lineHeight: 21,
    color: colors.text.secondary,
    marginBottom: spacing.lg,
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
    ...typography.styles.body, fontSize: 14, lineHeight: 21,
    color: colors.text.primary,
  },
  actionButton: {
    marginBottom: spacing.lg,
  },
  error: {
    ...typography.styles.caption,
    color: colors.danger,
    marginTop: spacing.sm,
  },
  message: {
    ...typography.styles.caption,
    color: colors.success,
    marginTop: spacing.sm,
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
