import { BrandLogo } from '@/components/common/BrandLogo';
import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { InputField } from '@/components/inputs/InputField';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/contexts/AuthContext';
import { requestResidentSms } from '@/services/phoneAuth';
import { phoneE164 } from '@/services/phoneRegistration';
import { colors, spacing, typography } from '@/theme';

export default function PhoneLoginScreen() {
  const router = useRouter();
  const { confirmSms } = useAuth();
  const [phone, setPhone] = useState('');
  const [challenge, setChallenge] = useState<{ phone: string; verificationId: string } | null>(null);
  const [code, setCode] = useState('');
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
    busy.current = true; setLoading(true); setError('');
    try {
      const remember = await AsyncStorage.getItem('ligtas:remember-me:v1').catch(() => null);
      await confirmSms({ ...challenge, code, remember: remember === 'true' });
      router.replace('/(tabs)/home');
    }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to sign in.'); }
    finally { busy.current = false; setLoading(false); }
  };
  return <ScreenContainer scrollable contentContainerStyle={styles.container}><View style={styles.card}>
      <View style={{ alignItems: 'center', marginBottom: 12 }}><BrandLogo width={96} transparentBlue /></View>
    <Text style={styles.title}>Sign in with SMS</Text>
    <Text>Use the mobile number you registered with. Google processes this number for verification and abuse prevention. SMS charges may apply.</Text>
    <InputField style={{ fontSize: 14, lineHeight: 21 }} label="Mobile number" placeholder="0912 345 6789" value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={!challenge && !loading} />
    {challenge ? <><Text>SMS sent. Enter the 6-digit code from your latest message.</Text><InputField style={{ fontSize: 14, lineHeight: 21 }} label="SMS verification code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" maxLength={6} editable={!loading} /></> : null}
    {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
    <PrimaryButton title={loading ? 'Please wait...' : challenge ? 'Verify and sign in' : 'Send SMS code'} onPress={challenge ? confirm : () => void send()} disabled={loading} fullWidth />
    {challenge ? <><TextButton title={cooldown ? 'Resend SMS (' + cooldown + 's)' : 'Resend SMS'} onPress={() => void send(true)} disabled={loading || cooldown > 0} /><TextButton title="Change phone number" onPress={() => { setChallenge(null); setCode(''); setError(''); }} disabled={loading} /></> : null}
    <TextButton title="Create Account" onPress={() => router.replace('/register')} disabled={loading} />
    <TextButton title="Back to login" onPress={() => router.replace('/')} disabled={loading} />
  </View></ScreenContainer>;
}
const styles = StyleSheet.create({ container: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg }, card: { gap: spacing.md, padding: spacing.xl, borderRadius: 24, backgroundColor: colors.surface.default, maxWidth: 500, width: '100%', alignSelf: 'center' }, title: { ...typography.styles.heading, fontSize: 26, lineHeight: 34, color: colors.text.primary } });
