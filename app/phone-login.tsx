import { BrandLogo } from '@/components/common/BrandLogo';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { InputField } from '@/components/inputs/InputField';
import { PasswordInput } from '@/components/inputs/PasswordInput';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';
import { Checkbox } from '@/components/common/Checkbox';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/contexts/AuthContext';
import { auth } from '@/services/firebase';
import { loginSession } from '@/services/loginSession';
import { colors, spacing, typography } from '@/theme';

export default function PhoneLoginScreen() {
  const router = useRouter();
  const { signInResident } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    void loginSession.readPreference().then(({ enabled, login }) => {
      if (!active) return;
      setRemember(enabled);
      if (login?.role === 'resident' && !login.identifier.includes('@')) setPhone(login.identifier);
    }).catch(() => undefined).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  const toggleRemember = () => {
    if (!ready || busy.current) return;
    const enabled = !remember;
    setRemember(enabled);
    void loginSession.setPreference(enabled).catch(() => setError('Unable to save your Remember Me preference on this device.'));
  };

  const login = async () => {
    if (busy.current || !ready) return;
    busy.current = true;
    setLoading(true);
    setError('');
    try {
      const canContinue = await signInResident(phone, password, remember);
      setPassword('');
      router.replace(canContinue ? '/(tabs)/home' : '/verify-email');
    } catch (failure) {
      if (auth.currentUser) router.replace('/');
      else setError(failure instanceof Error ? failure.message : 'Unable to sign in.');
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  return <ScreenContainer scrollable contentContainerStyle={styles.container}><View style={styles.card}>
    <View style={{ alignItems: 'center', marginBottom: 12 }}><BrandLogo width={96} transparentBlue /></View>
    <Text style={styles.title}>Sign in with Mobile Number</Text>
    <InputField style={styles.field} label="Mobile Number" placeholder="0912 345 6789" value={phone} onChangeText={setPhone} keyboardType="phone-pad" editable={ready && !loading} />
    <PasswordInput style={styles.field} label="Password" value={password} onChangeText={setPassword} editable={!loading} />
    <Checkbox label="Remember me" checked={remember} onToggle={toggleRemember} />
    {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
    <PrimaryButton title={loading ? 'Logging in...' : 'Login'} onPress={() => void login()} disabled={!ready || loading} fullWidth />
    <TextButton title="Recover an existing SMS account" onPress={() => router.push('/recover-mobile' as Href)} disabled={loading} />
    <TextButton title="Create Account" onPress={() => router.replace('/register')} disabled={loading} />
    <TextButton title="Back to login" onPress={() => router.replace('/')} disabled={loading} />
  </View></ScreenContainer>;
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg },
  card: { gap: spacing.md, padding: spacing.xl, borderRadius: 24, backgroundColor: colors.surface.default, maxWidth: 500, width: '100%', alignSelf: 'center' },
  title: { ...typography.styles.heading, fontSize: 26, lineHeight: 34, color: colors.text.primary },
  field: { fontSize: 14, lineHeight: 21 },
});
