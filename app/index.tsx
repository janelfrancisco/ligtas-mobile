import { BrandLogo } from '@/components/common/BrandLogo';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, SafeAreaView, ScrollView, StyleSheet, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { colors, radius, spacing, typography, fontFamily } from '@/theme';
import { InputField } from '@/components/inputs/InputField';
import { PasswordInput } from '@/components/inputs/PasswordInput';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { TextButton } from '@/components/buttons/TextButton';
import { Checkbox } from '@/components/common/Checkbox';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useAuth } from '@/contexts/AuthContext';
import { requiresEmailVerification } from '@/services/api';
import { loginSession } from '@/services/loginSession';
import { useLanguage } from '@/contexts/LanguageContext';

type Profile = 'official' | 'resident';

export default function LoginScreen() {
  const router = useRouter();
  const { signInOfficial, signInResident, signOut, user, initializing, sessionError, restoringProfile, retrySession } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [profile, setProfile] = useState<Profile>('resident');
  const [officialId, setOfficialId] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const busy = useRef(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [rememberPreferenceLoaded, setRememberPreferenceLoaded] = useState(false);
  const manualLogin = useRef(false);
  const isOfficial = profile === 'official';
  const userId = user?.id;
  const userRole = user?.role;
  const needsVerification = user ? requiresEmailVerification(user) : false;
  const selectProfile = (next: Profile) => { setProfile(next); setError(''); };
  useEffect(() => {
    let active = true;
    void loginSession.readPreference().then(({ enabled, login }) => {
      if (!active) return;
      setRemember(enabled);
      if (login) {
        setProfile(login.role);
        if (login.role === 'official') setOfficialId(login.identifier);
        else setPhone(login.identifier);
      }
    })
      .catch(() => undefined)
      .finally(() => { if (active) setRememberPreferenceLoaded(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (initializing || !userId || manualLogin.current) return;
    if (userRole === 'BARANGAY_OFFICIAL' || userRole === 'LGU_ADMIN') {
      router.replace('/official/dashboard');
    } else if (userRole === 'RESIDENT') {
      router.replace(needsVerification ? '/verify-email' : '/(tabs)/home');
    } else {
      void signOut();
    }
  }, [needsVerification, initializing, router, signOut, userId, userRole]);
  const toggleRemember = () => {
    if (!rememberPreferenceLoaded || busy.current) return;
    const next = !remember;
    setRemember(next);
    void loginSession.setPreference(next)
      .catch(() => setError('Unable to save your Remember Me preference on this device.'));
  };
  const login = async () => {
    if (busy.current) return;
    if (!rememberPreferenceLoaded) {
      setError('Loading your Remember Me preference. Please try again.');
      return;
    }
    busy.current = true;
    manualLogin.current = true;
    setError('');
    setLoading(true);
    try {
      if (isOfficial) {
        await signInOfficial(officialId, password, remember);
        setPassword('');
        router.replace('/official/dashboard');
      } else {
        const verified = await signInResident(phone, password, remember);
        setPassword('');
        router.replace(verified ? '/(tabs)/home' : '/verify-email');
      }
    } catch (err) {
      manualLogin.current = false;
      setError(err instanceof Error ? err.message : 'Unable to log in');
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  if (initializing || user || restoringProfile) {
    return <SafeAreaView style={[styles.safeArea, { alignItems: 'center', justifyContent: 'center', gap: spacing.lg }]}>
      <BrandLogo width={144} transparentBlue />
      {restoringProfile && !initializing && sessionError ? <>
        <Text accessibilityRole="alert" style={styles.restoreMessage}>{sessionError}</Text>
        <TextButton title="Retry loading account" onPress={retrySession} />
        <TextButton title="Sign out" onPress={() => void signOut().catch(() => undefined)} />
      </> : <ActivityIndicator color={colors.primary} accessibilityLabel="Restoring session" />}
    </SafeAreaView>;
  }

  return <SafeAreaView style={styles.safeArea}><ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled"><View style={styles.topSection}><BrandLogo width={144} transparentBlue /></View><View style={styles.card}><Text style={styles.profileLabel}>LOGIN PROFILE</Text><View style={styles.toggleRow}><ProfileToggle label="Official" icon="shield-outline" selected={isOfficial} onPress={() => selectProfile('official')} /><ProfileToggle label="Resident" icon="person-outline" selected={!isOfficial} onPress={() => selectProfile('resident')} /></View>{isOfficial ? <OfficialForm officialId={officialId} password={password} remember={remember} error={error || sessionError || ''} loading={loading} onOfficialId={setOfficialId} onPassword={setPassword} onRemember={toggleRemember} onLogin={login} onForgot={() => router.push('/forgot-password')} /> : <ResidentForm remember={remember} onRemember={toggleRemember} phone={phone} password={password} error={error || sessionError || ''} loading={loading} onPhone={setPhone} onPassword={setPassword} onLogin={login} onForgot={() => router.push('/forgot-password')} onRegister={() => router.push('/register')} />}{!isOfficial ? <TextButton title="Sign in with Mobile Number" onPress={() => router.push('/phone-login')} disabled={loading} /> : null}{!isOfficial ? <TextButton title="Recover an existing SMS account" onPress={() => router.push('/recover-mobile' as Href)} disabled={loading} /> : null}</View><View style={styles.languageSwitch} accessibilityRole="radiogroup"><Text style={styles.languageLabel}>Language</Text>{(['English', 'Filipino'] as const).map((option) => <Pressable key={option} accessibilityRole="radio" accessibilityState={{ selected: language === option }} onPress={() => void setLanguage(option).catch(() => setError(t('Unable to save your language preference on this device.')))} style={[styles.languageOption, language === option && styles.languageOptionActive]}><Text style={[styles.languageOptionText, language === option && styles.languageOptionTextActive]}>{option === 'English' ? 'EN' : 'FIL'}</Text></Pressable>)}</View><Text style={styles.versionText}>Version 1.0</Text></ScrollView></SafeAreaView>;
}

function ProfileToggle({ label, icon, selected, onPress }: { label: string; icon: 'shield-outline' | 'person-outline'; selected: boolean; onPress: () => void }) { return <Pressable accessibilityRole="radio" accessibilityState={{ selected }} onPress={onPress} style={[styles.toggleItem, selected && styles.toggleActive]}><Ionicons name={icon} size={18} color={selected ? colors.primary : colors.text.secondary} /><Text style={[styles.toggleText, selected && styles.toggleTextActive]}>{label}</Text></Pressable>; }
function OfficialForm({ officialId, password, remember, error, loading, onOfficialId, onPassword, onRemember, onLogin, onForgot }: { officialId: string; password: string; remember: boolean; error: string; loading: boolean; onOfficialId: (value: string) => void; onPassword: (value: string) => void; onRemember: () => void; onLogin: () => void; onForgot: () => void }) { return <><View style={styles.fieldGroup}><InputField style={{ fontSize: 14, lineHeight: 21 }} label="Official ID / Email" placeholder="official@example.com" autoCapitalize="none" autoCorrect={false} value={officialId} onChangeText={onOfficialId} /><PasswordInput style={{ fontSize: 14, lineHeight: 21 }} label="Password" placeholder="••••••••" autoCapitalize="none" autoCorrect={false} value={password} onChangeText={onPassword} containerStyle={styles.inputSpacing} errorMessage={error} /></View><View style={styles.inlineRow}><Checkbox label="Remember Me" checked={remember} onToggle={onRemember} labelStyle={styles.rememberMeText} /><TextButton title="Forgot Password?" textStyle={styles.forgotPasswordText} onPress={onForgot} /></View><PrimaryButton title={loading ? 'Logging in...' : 'LOGIN'} fullWidth onPress={onLogin} disabled={loading} style={styles.loginButton} /></>; }
function ResidentForm({ remember, onRemember, phone, password, error, loading, onPhone, onPassword, onLogin, onForgot, onRegister }: { remember: boolean; onRemember: () => void; phone: string; password: string; error: string; loading: boolean; onPhone: (value: string) => void; onPassword: (value: string) => void; onLogin: () => void; onForgot: () => void; onRegister: () => void }) { return <><View style={styles.fieldGroup}><InputField style={{ fontSize: 14, lineHeight: 21 }} label="Email / Mobile Number" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} value={phone} onChangeText={onPhone} /><PasswordInput style={{ fontSize: 14, lineHeight: 21 }} label="Password" placeholder="••••••••" value={password} onChangeText={onPassword} containerStyle={{ marginTop: spacing.md }} errorMessage={error} /></View><View style={styles.inlineRow}><Checkbox label="Remember me" checked={remember} onToggle={onRemember} labelStyle={styles.rememberMeText} /><TextButton title="Forgot Password?" textStyle={styles.forgotPasswordText} onPress={onForgot} /></View><PrimaryButton title={loading ? 'Logging in...' : 'Login'} fullWidth onPress={onLogin} disabled={loading} style={styles.loginButton} /><View style={styles.footerRow}><Text style={styles.footerText}>{"Don't have an account?"}</Text><TextButton title="Create Account" onPress={onRegister} /></View></>; }

const styles = StyleSheet.create({restoreMessage:{textAlign:'center',paddingHorizontal:spacing.lg,color:colors.text.secondary},safeArea:{flex:1,backgroundColor:'#E7F1FB'},container:{flexGrow:1,paddingHorizontal:spacing.lg,paddingVertical:spacing.xl,alignItems:'center',justifyContent:'space-between'},topSection:{alignItems:'center',marginBottom:spacing.md,width:'100%'},logoContainer:{width:76,height:76,borderRadius:radius.xl,backgroundColor:colors.primary,alignItems:'center',justifyContent:'center',marginBottom:spacing.md,shadowColor:colors.primary,shadowOffset:{width:0,height:10},shadowOpacity:.15,shadowRadius:20,elevation:6},appName:{...typography.styles.title, color:colors.text.primary,fontFamily:fontFamily.extraBold,fontSize: 40,lineHeight:38,letterSpacing:1.5,marginBottom:spacing.sm},logoDivider:{width:60,height:4,borderRadius:radius.full,backgroundColor:colors.primary},card:{width:'100%',maxWidth:500,backgroundColor:'#FBFCFF',borderRadius:32,padding:spacing.xl,shadowColor:colors.text.inverse,shadowOffset:{width:0,height:14},shadowOpacity:.12,shadowRadius:32,elevation:16},profileLabel:{...typography.styles.caption,color:colors.text.secondary,textTransform:'uppercase',letterSpacing:1.2,marginBottom:spacing.sm},toggleRow:{flexDirection:'row',marginBottom:spacing.lg},toggleItem:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',marginHorizontal:spacing.xs,paddingVertical:spacing.sm,borderRadius:radius.lg,borderWidth:1,borderColor:colors.border.default,backgroundColor:colors.background.default,gap:5},toggleActive:{backgroundColor:'#E4F5FF',borderColor:colors.primary},toggleText:{...typography.styles.body, fontSize: 14, lineHeight: 21,color:colors.text.secondary},toggleTextActive:{color:colors.primary,fontFamily:fontFamily.semibold},fieldGroup:{marginBottom:spacing.lg},inputSpacing:{marginTop:spacing.md},prefixContainer:{paddingHorizontal:spacing.sm,paddingVertical:spacing.xs,backgroundColor:'#F5F9FF',borderRadius:radius.md},prefixText:{...typography.styles.body, fontSize: 14, lineHeight: 21,color:colors.text.primary},inlineRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:spacing.lg},rememberMeText:{fontSize:13,color:colors.text.secondary},forgotPasswordText:{fontSize:12,color:colors.primary},loginButton:{marginBottom:spacing.lg},footerRow:{alignItems:'center'},footerText:{...typography.styles.caption,color:colors.text.secondary,marginBottom:spacing.xs},languageSwitch:{minHeight:34,marginTop:spacing.md,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},languageLabel:{...typography.styles.caption,color:colors.text.secondary,marginRight:2},languageOption:{minWidth:42,height:30,borderRadius:radius.md,borderWidth:1,borderColor:colors.border.default,alignItems:'center',justifyContent:'center',backgroundColor:colors.background.default},languageOptionActive:{borderColor:colors.primary,backgroundColor:'#E4F5FF'},languageOptionText:{...typography.styles.caption,fontFamily:fontFamily.medium,color:colors.text.secondary},languageOptionTextActive:{color:colors.primary,fontFamily:fontFamily.bold},versionText:{...typography.styles.caption,color:colors.text.secondary,marginTop:spacing.sm}});
