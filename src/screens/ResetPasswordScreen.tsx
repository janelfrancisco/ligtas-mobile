import { BrandLogo } from '@/components/common/BrandLogo';
import { useState } from 'react';
import { ScrollView, StyleSheet, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, spacing, typography, fontFamily } from '@/theme';
import { PasswordInput } from '@/components/inputs/PasswordInput';
import { InputField } from '@/components/inputs/InputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useAuth } from '@/contexts/AuthContext';
import { changePassword, connectAccountEmail } from '@/services/api';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const save = async (connect = false) => {
    if (busy) return;
    setError(''); setMessage('');
    if (!current) { setError('Enter your current password.'); return; }
    if (!connect && password !== confirm) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      if (connect) {
        await connectAccountEmail(email, current);
        setMessage('Check your new email and confirm the link. After confirmation, use that email to sign in and recover your password.');
      } else {
        await changePassword(current, password);
        setMessage('Your password has been changed.');
        setPassword(''); setConfirm('');
      }
      setCurrent('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to update account.'); }
    finally { setBusy(false); }
  };
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Pressable accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
        </Pressable>
        <View style={styles.card}>
      <View style={{ alignItems: 'center', marginBottom: 12 }}><BrandLogo width={96} transparentBlue /></View>
          <Text style={styles.title}>Change Password</Text>
          {!user ? <TextButton title="Return to Login" onPress={() => router.replace('/')} /> : <>
            <PasswordInput style={{ fontSize: 14, lineHeight: 21 }} label="Current Password" value={current} onChangeText={setCurrent} />
            <PasswordInput style={{ fontSize: 14, lineHeight: 21 }} label="New Password" value={password} onChangeText={setPassword} containerStyle={styles.inputSpacing} />
            <PasswordInput style={{ fontSize: 14, lineHeight: 21 }} label="Confirm Password" value={confirm} onChangeText={setConfirm} containerStyle={styles.inputSpacing} />
            <PrimaryButton title={busy ? 'Saving...' : 'Change Password'} disabled={busy} onPress={() => save()} style={styles.inputSpacing} />
            <Text style={[styles.subtitle, styles.inputSpacing]}>Account email: {user.email.endsWith('@ligtas.local') ? 'Not connected' : user.email}</Text>
            <InputField style={{ fontSize: 14, lineHeight: 21 }} label="New Account Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <TextButton title="Verify New Email" onPress={() => save(true)} disabled={busy} />
          </>}
          {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
          {message ? <Text accessibilityRole="alert" style={{ color: colors.success }}>{message}</Text> : null}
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
