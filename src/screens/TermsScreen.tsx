import { SafeAreaView, ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, spacing, typography, fontFamily } from '@/theme';

const sections = [
  {
    title: 'Acceptance of Terms',
    body:
      'By using the LigTAS mobile application, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service. These terms apply to all residents, officials, and visitors using the app for communication, updates, and local service access.',
  },
  {
    title: 'User Responsibilities',
    body:
      'Users are responsible for keeping their accounts secure, using accurate information, and acting in good faith when interacting with local services or other users. You agree not to misuse the app for fraud, harassment, misleading communication, or any activity that may disrupt community operations.',
  },
  {
    title: 'Acceptable Use',
    body:
      'The app is intended for official municipal and resident community use. You agree not to upload or transmit content that is abusive, unlawful, deceptive, harmful, or otherwise inconsistent with community standards and public service use. LigTAS may review or restrict access when misuse is identified.',
  },
  {
    title: 'Emergency Disclaimer',
    body:
      'LigTAS is a communication and information platform, not an emergency response system. We do not guarantee real-time emergency dispatch, and users should always contact the appropriate local authority or emergency service for urgent incidents and critical situations.',
  },
  {
    title: 'Limitation of Liability',
    body:
      'LigTAS is provided on an as-is basis. While we strive to maintain accurate and helpful information, we do not guarantee uninterrupted service, data completeness, or error-free operation. We are not liable for indirect, incidental, or consequential damages arising from use of the application.',
  },
  {
    title: 'Contact Information',
    body:
      'For questions regarding these terms or app usage, please contact the designated support team through the official communication channel provided in the app or on the municipality support page. We will respond to inquiries during regular support hours.',
  },
];

export default function TermsScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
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

        <View style={styles.headerBlock}>
          <Text style={styles.title}>Terms of Service</Text>
          <Text style={styles.subtitle}>Last updated: July 2026</Text>
        </View>

        <View style={styles.card}>
          {sections.map((section) => (
            <View key={section.title} style={styles.section}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.bodyText}>{section.body}</Text>
            </View>
          ))}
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
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  headerRow: {
    width: '100%',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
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
  headerBlock: {
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.styles.heading,
    color: colors.text.primary,
    fontFamily: fontFamily.extraBold,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.styles.caption,
    color: colors.text.secondary,
  },
  card: {
    width: '100%',
    backgroundColor: '#FBFCFF',
    borderRadius: 28,
    padding: spacing.lg,
    shadowColor: colors.text.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 6,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.styles.body,
    color: colors.text.primary,
    fontFamily: fontFamily.semibold,
    marginBottom: spacing.xs,
  },
  bodyText: {
    ...typography.styles.body,
    color: colors.text.secondary,
    lineHeight: 24,
  },
});
