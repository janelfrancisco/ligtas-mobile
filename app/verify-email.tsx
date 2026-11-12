import { BrandLogo } from '@/components/common/BrandLogo';
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';
import { useAuth } from '@/contexts/AuthContext';
import { resendResidentVerification } from '@/services/api';
import { colors, spacing, typography } from '@/theme';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ sent?: string; deliveryError?: string }>();
  const { user, refreshVerification, signOut, initializing } = useAuth();
  const [message, setMessage] = useState(params.sent === '1' ? 'Verification email sent. Check your inbox and spam folder.' : 'Open the verification link in your email, then return here.');
  const [error, setError] = useState(params.sent === '0' ? (params.deliveryError || 'Your account was created, but the verification email could not be sent. Please try Resend email.') : '');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(params.sent === '1' ? 60 : 0);
  const running = useRef(false);
  const [verified, setVerified] = useState<string | null>(null);
  const account = useRef(user?.id);
  const check = async (automatic = false) => {
    if (running.current || !user) return;
    const uid = user.id;
    running.current = true;
    if (!automatic) { setBusy(true); setError(''); }
    try {
      const confirmed = await refreshVerification();
      if (account.current !== uid) return;
      setVerified(confirmed ? uid : null);
      if (confirmed && !automatic) router.replace('/(tabs)/home');
      else if (!confirmed && !automatic) setError('Email is not verified yet. Open the latest verification link and try again.');
    } catch (err) { if (!automatic) setError(err instanceof Error ? err.message : 'Unable to check verification.'); }
    finally { running.current = false; setBusy(false); }
  };
  useEffect(() => {
    account.current = user?.id;
    void Promise.resolve().then(() => check(true));
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') void check(true); });
    const timer = setInterval(() => { if (AppState.currentState === 'active') void check(true); }, 5000);
    return () => { account.current = undefined; subscription.remove(); clearInterval(timer); };
    // The listener needs the current signed-in account and refresh callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  const resend = async () => {
    if (running.current || cooldown) return;
    running.current = true; setBusy(true); setError('');
    try {
      const sent = await resendResidentVerification();
      if (!sent) { await refreshVerification(); router.replace('/(tabs)/home'); return; }
      setMessage('Verification email sent. Check your inbox and spam folder.'); setCooldown(60);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to send verification email.'); }
    finally { running.current = false; setBusy(false); }
  };
  const leave = async () => {
    if (running.current) return;
    running.current = true; setBusy(true); setError('');
    try { await signOut(); router.replace('/'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to sign out.'); }
    finally { running.current = false; setBusy(false); }
  };
  return <ScreenContainer scrollable contentContainerStyle={styles.container}>
    <View style={styles.card}>
      <View style={{ alignItems: 'center', marginBottom: 12 }}><BrandLogo width={96} transparentBlue /></View>
      <Ionicons name="mail-unread-outline" size={52} color={colors.primary} />
      <Text style={styles.title}>Verify your email</Text>
      <Text style={styles.email}>{user?.email || 'Your registered email'}</Text>
      <Text style={styles.body}>{message}</Text>
      <Text style={styles.body}>Tap the link sent by LigTAS, then come back to this screen. Use the latest email if you requested another link.</Text>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {!user && !initializing ? <Text style={styles.body}>Sign in with your registered email to continue verification.</Text> : null}
      <PrimaryButton title={busy ? 'Please wait...' : "I've verified my email"} onPress={() => void check()} disabled={busy || !user || verified !== user.id} fullWidth />
      <TextButton title={cooldown ? 'Resend email (' + cooldown + 's)' : 'Resend email'} onPress={resend} disabled={busy || !user || cooldown > 0} />
      <TextButton title="Back to login" onPress={leave} disabled={busy} />
    </View>
  </ScreenContainer>;
}
const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg },
  card: { width: '100%', maxWidth: 500, alignSelf: 'center', gap: spacing.md, borderRadius: 24, backgroundColor: colors.surface.default, padding: spacing.xl },
  title: { ...typography.styles.heading, fontSize: 26, lineHeight: 34, color: colors.text.primary },
  email: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.primary },
  body: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.secondary },
  error: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: '#B42318' },
});
