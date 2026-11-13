import { BrandLogo } from '@/components/common/BrandLogo';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, spacing, typography, fontFamily } from '@/theme';
import { PrimaryButton } from '@/components/buttons/PrimaryButton';
import { LocalizedText as Text } from '@/components/common/LocalizedText';

export default function SuccessScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.content}>
          <View style={{ alignItems: 'center', marginBottom: 12 }}><BrandLogo width={96} transparentBlue /></View>
          <View style={styles.iconContainer}>
            <Ionicons name="checkmark-circle" size={92} color={colors.primary} />
          </View>

          <Text style={styles.title}>Registration Successful</Text>
          <Text style={styles.subtitle}>
            Your account is ready. {"\n"} Please log in to continue.
          </Text>

          <PrimaryButton title="Go to Login" fullWidth onPress={() => router.replace('/')} style={styles.button} />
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    backgroundColor: '#FBFCFF',
    borderRadius: 32,
    padding: spacing.xl,
    shadowColor: colors.text.inverse,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 32,
    elevation: 16,
  },
  iconContainer: {
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.styles.title, fontSize: 22, lineHeight: 30,
    color: colors.text.primary,
    marginBottom: spacing.sm,
    fontFamily: fontFamily.extraBold,
  },
  subtitle: {
    ...typography.styles.body, fontSize: 14, lineHeight: 21,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  button: {
    marginTop: spacing.sm,
  },
});
