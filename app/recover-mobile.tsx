import { BrandLogo } from '@/components/common/BrandLogo';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { InputField } from '@/components/inputs/InputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { PasswordInput } from '@/components/inputs/PasswordInput';
import { requestResidentSms } from '@/services/phoneAuth';
import { useAuth } from '@/contexts/AuthContext';
import { auth } from '@/services/firebase';
import { phoneE164 } from '@/services/phoneRegistration';
import { colors, spacing, typography } from '@/theme';

export default function RecoverMobileScreen() {
  const router = useRouter();
  const { completeMobileRecovery } = useAuth();
  const [phone, setPhone] = useState('');
  const [challenge, setChallenge] = useState<{ phone: string; verificationId: string } | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const busy = useRef(false);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  const send = async (resend = false) => {
    if (busy.current || (resend && cooldown)) return;
    busy.current = true; setLoading(true); setError('');
    try {
      const number = challenge?.phone || phoneE164(phone);
      const result = await requestResidentSms(number, resend);
      setChallenge({ phone: number, verificationId: result.verificationId });
      setCode(result.autoCode || ''); setCooldown(60);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to send SMS.'); }
    finally { busy.current = false; setLoading(false); }
  };
  const confirm = async () => {
    if (busy.current || !challenge) return;
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
    busy.current = true; setLoading(true); setError('');
    try {
      await completeMobileRecovery({ ...challenge, code, password });
      setPassword('');
      setConfirmPassword('');
      router.replace('/(tabs)/home');
    }
    catch (err) {
      if (auth.currentUser) router.replace('/');
      else setError(err instanceof Error ? err.message : 'Unable to set a password.');
    }
    finally { busy.current = false; setLoading(false); }
  };
  return <ScreenContainer scrollable contentContainerStyle={styles.container}><View style={styles.card}>
      <View style={{ alignItems: 'center', marginBottom: 12 }}><BrandLogo width={96} transparentBlue /></View>
    <Text style={styles.title}>Set a password for an existing account</Text>
    <Text>If you previously signed in with SMS, verify your existing number to add a password to the same account.</Text>
    <InputField style={{ fontSize: 14, lineHeight: 21 }} label="Mobile number" placeholder="0912 345 6789" value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={!challenge && !loading} />
    {challenge ? <><Text>SMS sent. Enter the 6-digit code from your latest message.</Text><InputField style={{ fontSize: 14, lineHeight: 21 }} label="SMS verification code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" maxLength={6} editable={!loading} />
      <PasswordInput label="Password" value={password} onChangeText={setPassword} editable={!loading} />
      <PasswordInput label="Confirm Password" value={confirmPassword} onChangeText={setConfirmPassword} editable={!loading} />
    </> : null}
    {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
    <PrimaryButton title={loading ? 'Please wait...' : challenge ? 'Set password' : 'Send SMS code'} onPress={challenge ? confirm : () => void send()} disabled={loading} fullWidth />
    {challenge ? <><TextButton title={cooldown ? 'Resend SMS (' + cooldown + 's)' : 'Resend SMS'} onPress={() => void send(true)} disabled={loading || cooldown > 0} /><TextButton title="Change phone number" onPress={() => { setChallenge(null); setCode(''); setError(''); }} disabled={loading} /></> : null}
    <TextButton title="Back to login" onPress={() => router.replace('/phone-login')} disabled={loading} />
  </View></ScreenContainer>;
}
const styles = StyleSheet.create({ container: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg }, card: { gap: spacing.md, padding: spacing.xl, borderRadius: 24, backgroundColor: colors.surface.default, maxWidth: 500, width: '100%', alignSelf: 'center' }, title: { ...typography.styles.heading, fontSize: 26, lineHeight: 34, color: colors.text.primary } });
