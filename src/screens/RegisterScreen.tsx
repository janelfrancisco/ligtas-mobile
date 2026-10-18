import { useEffect, useRef, useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, spacing, typography, fontFamily } from '@/theme';
import { InputField } from '@/components/inputs/InputField';
import { PasswordInput } from '@/components/inputs/PasswordInput';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';
import { Checkbox } from '@/components/common/Checkbox';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useAuth } from '@/contexts/AuthContext';
import { requestResidentSms } from '@/services/phoneAuth';
import { validatePhoneResident, type PhoneResidentInput } from '@/services/phoneRegistration';
import { validateResidentRegistration } from '@/services/residentRegistration';
import { watchBarangays, type Barangay } from '@/services/barangays';

export default function RegisterScreen() {
  const router = useRouter();
  const { signUpResident, confirmSms } = useAuth();
  const [isTermsAccepted, setIsTermsAccepted] = useState(false);
  const [barangays, setBarangays] = useState<Barangay[]>([]);
  const [name, setName] = useState('');
  const [barangay, setBarangay] = useState('');
  const [barangayId, setBarangayId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState<'email' | 'phone'>('email');
  const [challenge, setChallenge] = useState<{ verificationId: string; registration: PhoneResidentInput } | null>(null);
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const busy = useRef(false);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  const selectMethod = (value: 'email' | 'phone') => {
    if (busy.current) return;
    setMethod(value); setChallenge(null); setCode(''); setError('');
  };
  const sendSms = async (resend = false) => {
    if (busy.current || (resend && cooldown)) return;
    if (!isTermsAccepted) { setError('Please accept the Terms of Service and Privacy Policy.'); return; }
    busy.current = true; setLoading(true); setError('');
    try {
      const registration = validatePhoneResident(challenge?.registration || { name, phone, barangayId });
      const result = await requestResidentSms(registration.phone, resend);
      setChallenge({ verificationId: result.verificationId, registration });
      setCode(result.autoCode || ''); setCooldown(60);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to send SMS.'); }
    finally { busy.current = false; setLoading(false); }
  };

  useEffect(() => watchBarangays(setBarangays, () => setError('Unable to load barangays.')), []);

  const createAccount = async () => {
    if (busy.current) return;
    if (method === 'phone') {
      if (!challenge) { await sendSms(); return; }
      busy.current = true; setLoading(true); setError('');
      try {
        await confirmSms({ phone: challenge.registration.phone, verificationId: challenge.verificationId, code, registration: challenge.registration });
        router.replace('/(tabs)/home');
      } catch (err) { setError(err instanceof Error ? err.message : 'Unable to verify SMS.'); }
      finally { busy.current = false; setLoading(false); }
      return;
    }
    setError('');
    if (!isTermsAccepted || !name.trim() || !phone.trim() || !email.trim() || !password) {
      setError('Please complete all required fields.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    busy.current = true; setLoading(true);
    try {
      validateResidentRegistration({ name, phone, email, password, barangayId });
      const delivery = await signUpResident({ name, phone, email, password, barangayId });
      router.replace({ pathname: '/verify-email', params: { sent: delivery.verificationSent ? '1' : '0', deliveryError: delivery.verificationError || '' } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account');
    } finally {
      busy.current = false; setLoading(false);
    }
  };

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
          <View style={styles.barangayOptions}>
            {(['email', 'phone'] as const).map(value => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: method === value }} disabled={loading} style={[styles.barangayOption, method === value && styles.barangayOptionActive]} onPress={() => selectMethod(value)}><Text>{value === 'email' ? 'Email registration' : 'Phone registration'}</Text></Pressable>)}
          </View>
          {method === 'phone' ? <Text style={styles.termsText}>Register with your mobile number and an SMS code. No email or password is required. Google processes this number for verification and abuse prevention. SMS charges may apply.</Text> : null}

          <View style={styles.fieldGroup}>
            <InputField editable={!challenge && !loading} label="Full Name" placeholder="e.g. Juan Dela Cruz" autoCapitalize="words" value={name} onChangeText={setName} />
            <InputField
              editable={!challenge && !loading}
              label="Barangay"
              placeholder="Choose barangay"
              value={barangay}
              onChangeText={(value) => { setBarangay(value); setBarangayId(''); }}
              containerStyle={styles.inputFieldSpacing}
              rightElement={
                <Ionicons name="chevron-down" size={18} color={colors.text.secondary} />
              }
            />
            {barangays.length > 0 ? (
              <View style={styles.barangayOptions}>
                {barangays.map((item) => (
                  <Pressable
                    key={item.id}
                    disabled={!!challenge || loading}
                    style={[styles.barangayOption, barangayId === item.id && styles.barangayOptionActive]}
                    onPress={() => {
                      setBarangay(item.name);
                      setBarangayId(item.id);
                    }}
                  >
                    <Text style={[styles.barangayOptionText, barangayId === item.id && styles.barangayOptionTextActive]}>{item.name}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <InputField
              editable={!challenge && !loading}
              label="Mobile Number"
              placeholder="912 345 6789"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              leftElement={
                <View style={styles.prefixContainer}>
                  <Text style={styles.prefixText}>+63</Text>
                </View>
              }
              containerStyle={styles.inputFieldSpacing}
            />
            {method === 'email' ? <>
            <InputField label="Email" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} value={email} onChangeText={setEmail} containerStyle={styles.inputFieldSpacing} />
            <Text style={styles.termsText}>Use this email to log in, verify your account, and reset your password.</Text>
            <PasswordInput label="Password" placeholder="••••••••" value={password} onChangeText={setPassword} containerStyle={styles.inputFieldSpacing} />
            <PasswordInput label="Confirm Password" placeholder="••••••••" value={confirmPassword} onChangeText={setConfirmPassword} containerStyle={styles.inputFieldSpacing} errorMessage={error} />
            </> : challenge ? <>
              <Text style={styles.termsText}>SMS sent. Enter the 6-digit code from your latest message.</Text>
              <InputField label="SMS verification code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="sms-otp" textContentType="oneTimeCode" maxLength={6} editable={!loading} />
              <TextButton title={cooldown ? 'Resend SMS (' + cooldown + 's)' : 'Resend SMS'} disabled={loading || cooldown > 0} onPress={() => void sendSms(true)} />
              <TextButton title="Change phone number" disabled={loading} onPress={() => { setChallenge(null); setCode(''); setError(''); }} />
            </> : null}
            {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
          </View>

          <PrimaryButton
            title={loading ? 'Please wait...' : method === 'phone' ? (challenge ? 'Verify and create account' : 'Send SMS code') : 'Create Account'}
            fullWidth
            onPress={createAccount}
            style={styles.actionButton}
            textStyle={styles.createButtonText}
            disabled={!isTermsAccepted || loading}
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
  barangayOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  barangayOption: {
    borderWidth: 1,
    borderColor: '#D6E3FB',
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    backgroundColor: colors.surface.default,
  },
  barangayOptionActive: {
    borderColor: colors.primary,
    backgroundColor: '#EAF3FF',
  },
  barangayOptionText: {
    ...typography.styles.caption,
    color: colors.text.secondary,
  },
  barangayOptionTextActive: {
    color: colors.primary,
    fontFamily: fontFamily.semibold,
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
