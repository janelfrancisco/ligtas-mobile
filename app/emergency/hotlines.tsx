import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { watchEmergencyContacts, type EmergencyContact } from '@/services/emergency';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

function contactColor(type: string) {
  return type.toLowerCase().includes('red cross') ? colors.primary : '#DC2626';
}

export default function HotlinesScreen() {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [error, setError] = useState('');

  useEffect(() => watchEmergencyContacts(setContacts, () => setError('Unable to load emergency contacts.')), []);

  return (
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor="#FFF">
      <View style={styles.inner}>
        <View style={styles.heading}>
          <View style={styles.headingIcon}><Ionicons name="call" size={25} color="#DC2626" /></View>
          <View>
            <Text style={styles.title}>Emergency Contacts</Text>
            <Text style={styles.subtitle}>Tap a number to call for immediate help.</Text>
          </View>
        </View>

        <View style={styles.card}>
          {contacts.length ? contacts.map((contact, index) => (
            <View key={contact.id} style={[styles.row, index < contacts.length - 1 && styles.divider]}>
              <View style={styles.copy}>
                <Text style={styles.name}>{contact.name}</Text>
                <Text style={styles.number}>{contact.number || 'No number set'}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Call ${contact.name}`}
                disabled={!contact.number}
                onPress={() => Linking.openURL(`tel:${contact.number.replace(/[^0-9+]/g, '')}`)}
                style={[styles.call, { backgroundColor: contactColor(contact.type) }, !contact.number && styles.callDisabled]}
              >
                <Ionicons name="call" size={20} color="#FFF" />
              </Pressable>
            </View>
          )) : (
            <Text style={styles.empty}>{error || 'No emergency contacts found.'}</Text>
          )}
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: spacing.lg, paddingBottom: spacing.xl },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  headingIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FDEEEE', alignItems: 'center', justifyContent: 'center' },
  title: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 23, lineHeight: 30, color: colors.text.primary },
  subtitle: { ...typography.styles.caption, color: colors.text.secondary, marginTop: 2 },
  card: { borderWidth: 1, borderColor: colors.border.default, borderRadius: radius.lg, paddingHorizontal: spacing.md },
  row: { minHeight: 76, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border.default },
  copy: { flex: 1 },
  name: { ...typography.styles.body, fontFamily: fontFamily.semibold, color: colors.text.primary },
  number: { ...typography.styles.body, fontSize: 15, lineHeight: 21, color: colors.text.secondary, marginTop: 3 },
  call: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  callDisabled: { opacity: 0.35 },
  empty: { ...typography.styles.body, color: colors.text.secondary, textAlign: 'center', paddingVertical: spacing.xl },
});
