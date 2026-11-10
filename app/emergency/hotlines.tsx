import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { watchEmergencyContacts, type EmergencyContact } from '@/services/emergency';
import { groupPreparednessHotlines, hotlineCategories } from '@/components/common/preparednessHotlines';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

export default function HotlinesScreen() {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [error, setError] = useState('');

  useEffect(() => watchEmergencyContacts(setContacts, () => setError('Unable to load emergency contacts.')), []);

  const primaryContacts = groupPreparednessHotlines(contacts).primary.flatMap(group =>
    group.contacts.slice(0, 1).map(contact => ({ ...contact, name: group.name, category: group.category }))
  );

  return (
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor="#FFF">
      <View style={styles.inner}>
        <Text style={styles.title}>Emergency Hotlines</Text>

        <View style={styles.card}>
          {primaryContacts.length ? primaryContacts.map((contact, index) => (
            <View key={contact.id} style={[styles.row, index < primaryContacts.length - 1 && styles.divider]}>
              <View style={styles.copy}>
                <Text style={styles.name}>{contact.name}</Text>
                <Text style={styles.number}>{contact.number || 'No number set'}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Call ${contact.name}`}
                disabled={!contact.number}
                onPress={() => Linking.openURL(`tel:${contact.number.replace(/[^0-9+]/g, '')}`)}
                style={[styles.call, { backgroundColor: hotlineCategories[contact.category].color }, !contact.number && styles.callDisabled]}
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
  content: { paddingHorizontal: 18, paddingTop: spacing.md, paddingBottom: spacing.xl },
  inner: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { ...typography.styles.screenTitle, color: colors.text.primary, marginBottom: spacing.lg },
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
