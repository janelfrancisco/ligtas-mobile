import { BrandLogo } from '@/components/common/BrandLogo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Keyboard, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { validateResidentRegistration } from '@/services/residentRegistration';
import { watchBarangays, type Barangay } from '@/services/barangays';

const registrationBarangays = ['Borol 1st', 'Borol 2nd', 'Dalig', 'Longos', 'Panginay', 'Pulong Gubat', 'San Juan', 'Santol', 'Wawa'];

export default function RegisterScreen() {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { signUpResident } = useAuth();
  const [isTermsAccepted, setIsTermsAccepted] = useState(false);
  const [barangays, setBarangays] = useState<Barangay[]>([]);
  const [barangayOpen, setBarangayOpen] = useState(false);
  const [name, setName] = useState('');
  const [barangay, setBarangay] = useState('');
  const [barangayId, setBarangayId] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [formHeight, setFormHeight] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const busy = useRef(false);
  const scrollView = useRef<ScrollView>(null);
  const scrollContent = useRef<View>(null!);
  const scrollHeight = useRef(0);
  const scrollFrame = useRef<number | null>(null);
  // Some edge-to-edge Android windows report the IME without resizing the view.
  const keyboardOverlap = keyboardHeight && Math.max(0, formHeight + top + bottom + keyboardHeight - Dimensions.get('screen').height);
  const revealFocusedField = useCallback(() => {
    if (Platform.OS !== 'android') return;
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = null;
      const field = TextInput.State.currentlyFocusedInput();
      if (!field || !scrollContent.current || !scrollHeight.current) return;
      field.measureLayout(scrollContent.current, (_x, y, _width, height) => {
        if (field !== TextInput.State.currentlyFocusedInput()) return;
        scrollView.current?.scrollTo({ y: Math.max(0, y + height + spacing.md - scrollHeight.current), animated: true });
      });
    });
  }, []);

  useEffect(() => watchBarangays(setBarangays), []);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) => {
      setKeyboardHeight(endCoordinates.height);
      revealFocusedField();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
      if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    };
  }, [revealFocusedField]);

  const createAccount = async () => {
    if (busy.current) return;
    setError('');
    if (!isTermsAccepted || !name.trim() || !phone.trim() || !password) {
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
      if (!delivery.verificationRequired) { router.replace('/(tabs)/home'); return; }
      router.replace({ pathname: '/verify-email', params: { sent: delivery.verificationSent ? '1' : '0', deliveryError: delivery.verificationError || '' } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account');
    } finally {
      busy.current = false; setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.keyboardViewport} onLayout={({ nativeEvent }) => setFormHeight(nativeEvent.layout.height)}>
      <ScrollView ref={scrollView} innerViewRef={scrollContent} onLayout={({ nativeEvent }) => {
        scrollHeight.current = nativeEvent.layout.height;
        revealFocusedField();
      }} contentContainerStyle={styles.container} style={[styles.keyboardViewport, { marginBottom: keyboardOverlap }]}
        keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}>
        <View style={styles.topSection}>
          <BrandLogo width={144} transparentBlue />
        </View>

        <View style={styles.card}>
          <Text style={styles.profileLabel}>CREATE ACCOUNT</Text>

          <View style={styles.fieldGroup}>
            <InputField style={{ fontSize: 14, lineHeight: 21 }} editable={!loading} label="Full Name" placeholder="e.g. Juan Dela Cruz" autoCapitalize="words" value={name} onChangeText={setName} onFocus={revealFocusedField} />
            <View style={styles.inputFieldSpacing}>
              <Text style={styles.dropdownLabel}>Barangay</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Choose barangay" accessibilityState={{ expanded: barangayOpen, disabled: loading }} disabled={loading} style={styles.dropdownField} onPress={() => setBarangayOpen(open => !open)}>
                <Text style={styles.dropdownText}>{barangay || 'Choose barangay'}</Text>
                <Ionicons name={barangayOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.text.secondary} />
              </Pressable>
              {barangayOpen && !loading ? <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.dropdownList}>
                {registrationBarangays.map(name => <Pressable key={name} accessibilityRole="radio" accessibilityState={{ checked: barangay === name }} style={[styles.dropdownOption, barangay === name && styles.barangayOptionActive]} onPress={() => {
                  const existing = barangays.find(item => item.name.trim().toLowerCase() === name.toLowerCase());
                  setBarangay(name);
                  setBarangayId(existing?.id ?? `barangay_${name.toLowerCase().replace(/ /g, '_')}`);
                  setBarangayOpen(false);
                }}><Text translate={false} style={styles.dropdownText}>{name}</Text>{barangay === name ? <Ionicons name="checkmark" size={18} color={colors.primary} /> : null}</Pressable>)}
              </ScrollView> : null}
            </View>
            <InputField style={{ fontSize: 14, lineHeight: 21 }}
              editable={!loading}
              label="Mobile Number"
              placeholder="912 345 6789"
              keyboardType="phone-pad"
              onFocus={revealFocusedField}
              value={phone}
              onChangeText={setPhone}
              leftElement={
                <View style={styles.prefixContainer}>
                  <Text style={styles.prefixText}>+63</Text>
                </View>
              }
              containerStyle={styles.inputFieldSpacing}
            />
            <InputField style={{ fontSize: 14, lineHeight: 21 }} label="Email (optional)" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} value={email} onChangeText={setEmail} onFocus={revealFocusedField} containerStyle={styles.inputFieldSpacing} />
            <Text style={styles.termsText}>Add an email if you want email sign-in and password recovery.</Text>
            <PasswordInput style={{ fontSize: 14, lineHeight: 21 }} label="Password" placeholder="••••••••" value={password} onChangeText={setPassword} onFocus={revealFocusedField} containerStyle={styles.inputFieldSpacing} />
            <PasswordInput style={{ fontSize: 14, lineHeight: 21 }} label="Confirm Password" placeholder="••••••••" value={confirmPassword} onChangeText={setConfirmPassword} onFocus={revealFocusedField} containerStyle={styles.inputFieldSpacing} errorMessage={error} />
            {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
          </View>

          <PrimaryButton
            title={loading ? 'Please wait...' : 'Create Account'}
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
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  dropdownLabel: { ...typography.styles.body, color: colors.text.primary, marginBottom: spacing.xs },
  dropdownField: { minHeight: 48, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md, backgroundColor: colors.surface.default },
  dropdownText: { ...typography.styles.body, fontSize: 14, lineHeight: 21, color: colors.text.primary, flexShrink: 1 },
  dropdownList: { maxHeight: 220, marginTop: 4, borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.md, backgroundColor: colors.surface.default },
  dropdownOption: { minHeight: 44, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  safeArea: {
    flex: 1,
    backgroundColor: '#E7F1FB',
  },
  keyboardViewport: { flex: 1 },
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
    ...typography.styles.heading, fontSize: 26, lineHeight: 34,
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
    ...typography.styles.body, fontSize: 14, lineHeight: 21,
    color: colors.text.primary,
  },
  actionButton: {
    marginBottom: spacing.md,
  },
  createButtonText: {
    ...typography.styles.button,
    fontSize: 14,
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
