import { SafeAreaView, ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius, spacing, typography, fontFamily } from '@/theme';

const sections = [
  {
    title: 'Information We Collect',
    body:
      'LigTAS may collect basic account information such as your full name, barangay, mobile number, and contact details needed to provide secure access and local service updates. We may also collect information about app usage to improve service quality and reliability.',
  },
  {
    title: 'How Information Is Used',
    body:
      'Information is used to maintain account access, deliver public service updates, support resident communication, and improve the functionality of the app over time. We may use aggregated and de-identified information for operational monitoring and product enhancement.',
  },
  {
    title: 'Data Security',
    body:
      'We use reasonable safeguards to protect user information from unauthorized access, disclosure, or misuse. While no digital service can guarantee perfect security, we apply best practices in access control, secure storage, and system monitoring to reduce risk.',
  },
  {
    title: 'User Rights',
    body:
      'Users may request updates to their profile information or inquire about how their data is used through the official support channel. We will respond to reasonable requests in accordance with the app’s operational policies and local privacy guidance.',
  },
  {
    title: 'Data Retention',
    body:
      'We retain user information for as long as necessary to provide the app’s services, maintain account security, comply with operational requirements, and support legitimate service records. When no longer needed, data may be archived or securely removed according to policy.',
  },
  {
    title: 'Contact Information',
    body:
      'If you have concerns about your data or this Privacy Policy, please contact the designated support team through the official help channel. We welcome questions and will review privacy-related requests as part of our service process.',
  },
];

export default function PrivacyScreen() {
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
          <Text style={styles.title}>Privacy Policy</Text>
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
