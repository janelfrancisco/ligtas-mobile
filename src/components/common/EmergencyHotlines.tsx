import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Alert, Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { useLanguage } from '@/contexts/LanguageContext';
import type { EmergencyContact } from '@/services/emergency';
import { fontFamily, radius } from '@/theme';
import { groupPreparednessHotlines, hotlineCategories, hotlineDialUrl, searchHotlineGroups, type HotlineCategory, type HotlineGroup } from './preparednessHotlines';

function ContactCard({ group, searching }: { group: HotlineGroup; searching: boolean }) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const category = hotlineCategories[group.category];
  const tone = category.color;
  const numbers = expanded || searching ? group.contacts : group.contacts.slice(0, 1);
  const call = (number: string) => Linking.openURL(hotlineDialUrl(number)).catch(() => Alert.alert(t('Unable to open phone'), t('Dial the displayed number using your phone.')));
  return <View style={[styles.card, { backgroundColor: category.tint, borderColor: tone + '40' }]}>
    {numbers.map((contact, index) => <View style={[styles.numberRow, index > 0 && [styles.additionalRow, { borderTopColor: tone + '26' }]]} key={contact.id}>
      <View style={styles.numberText}><Text style={[styles.agencyName, { color: tone }]} translate={false}>{index === 0 ? group.name : contact.name}</Text><Text style={[styles.number, { color: tone }]} translate={false} selectable>{contact.number}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t('Call')} ${group.name}, ${contact.number}`} hitSlop={5} style={({ pressed }) => [styles.callButton, { backgroundColor: tone }, pressed && styles.pressed]} onPress={() => void call(contact.number)}><Ionicons name="call" size={18} color="#FFFFFF" accessible={false} /></Pressable>
    </View>)}
    {!group.contacts.length ? <Text style={[styles.agencyName, { color: tone, marginTop: 12 }]} translate={false}>{group.name}</Text> : null}
    {!group.contacts.length ? <Text style={styles.unavailable}>No saved number available.</Text> : null}
    {group.contacts.length > 1 && !searching ? <Pressable accessibilityRole="button" accessibilityLabel={`${t(expanded ? 'Show Fewer Numbers' : 'Show More Numbers')}: ${group.name}`} accessibilityState={{ expanded }} style={[styles.moreButton, { borderTopColor: tone + '26' }]} onPress={() => setExpanded(value => !value)}><Text style={[styles.moreText, { color: tone }]}>{expanded ? 'Show Fewer Numbers' : 'Show More Numbers'}</Text><Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color={tone} accessible={false} /></Pressable> : null}
  </View>;
}
export function EmergencyHotlines({ contacts, error }: { contacts: EmergencyContact[]; error?: string }) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [othersOpen, setOthersOpen] = useState(false);
  const catalog = useMemo(() => groupPreparednessHotlines(contacts), [contacts]);
  const primary = searchHotlineGroups(catalog.primary, query);
  const other = searchHotlineGroups(catalog.other, query);
  const searching = Boolean(query.trim());
  const categories = Object.keys(hotlineCategories) as HotlineCategory[];
  return <View style={styles.section}>
    <View style={styles.titleRow}><Ionicons name="call-outline" size={19} color="#C81E1E" accessible={false} /><Text accessibilityRole="header" style={styles.title}>Emergency Hotlines</Text></View>
    {error ? <Text style={styles.syncWarning} accessibilityRole="alert">{error}</Text> : null}
    <View style={styles.search}><Ionicons name="search-outline" size={18} color="#64748B" accessible={false} /><TextInput value={query} onChangeText={setQuery} placeholder={t('Search agency or number')} placeholderTextColor="#64748B" accessibilityLabel={t('Search emergency contacts')} style={styles.searchInput} autoCorrect={false} autoCapitalize="none" returnKeyType="search" />{query ? <Pressable accessibilityRole="button" accessibilityLabel={t('Clear search')} hitSlop={8} onPress={() => setQuery('')}><Ionicons name="close-circle" size={20} color="#64748B" /></Pressable> : null}</View>
    <View style={styles.list}>{primary.map(group => <ContactCard key={group.id} group={group} searching={searching} />)}</View>
    {searching && !primary.length && !other.length ? <Text style={styles.empty}>No contacts match your search.</Text> : null}
    {other.length ? <View style={styles.otherSection}>
      {searching ? <View style={styles.otherHeading}><Text accessibilityRole="header" style={styles.otherTitle}>Other Emergency Contacts</Text></View> : <Pressable accessibilityRole="button" accessibilityState={{ expanded: othersOpen }} style={styles.otherHeading} onPress={() => setOthersOpen(value => !value)}><Text style={styles.otherTitle}>Other Emergency Contacts</Text><View style={styles.otherHeadingEnd}><Text style={styles.count} translate={false}>{other.length}</Text><Ionicons name={othersOpen ? 'chevron-up' : 'chevron-down'} size={17} color="#526174" accessible={false} /></View></Pressable>}
      {othersOpen || searching ? categories.map(category => {
        const groups = other.filter(group => group.category === category);
        return groups.length ? <View key={category} style={styles.categoryGroup}><Text accessibilityRole="header" style={[styles.groupLabel, { color: hotlineCategories[category].color }]}>{hotlineCategories[category].label}</Text><View style={styles.list}>{groups.map(group => <ContactCard key={group.id} group={group} searching={searching} />)}</View></View> : null;
      }) : null}
    </View> : null}
  </View>;
}
const styles = StyleSheet.create({
  section: { marginBottom: 8 }, titleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 12 }, title: { fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 24, color: '#16324F' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12, marginBottom: 12, borderWidth: 1, borderColor: '#DCE5EE', borderRadius: radius.md, backgroundColor: '#FFFFFF' }, searchInput: { flex: 1, minWidth: 0, paddingVertical: 10, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18, color: '#334155' },
  list: { gap: 10 }, card: { minHeight: 62, paddingHorizontal: 13, borderWidth: 1, borderRadius: radius.md }, agencyName: { fontFamily: fontFamily.medium, fontSize: 15, lineHeight: 21 },
  numberRow: { minHeight: 62, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 9 }, additionalRow: { borderTopWidth: 1, borderTopColor: '#E2D8DC' }, numberText: { flex: 1, minWidth: 0 }, number: { fontFamily: fontFamily.medium, fontSize: 16, lineHeight: 21, marginTop: 1 }, callButton: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' }, pressed: { opacity: 0.75 },
  moreButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 40, marginTop: 8, borderTopWidth: 1, borderTopColor: '#E2D8DC' }, moreText: { color: '#0755A4', fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 19 }, unavailable: { marginTop: 4, marginBottom: 12, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18, color: '#64748B' },
  otherSection: { marginTop: 14 }, otherHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 48, paddingHorizontal: 12, backgroundColor: '#F1F5F9', borderRadius: radius.md }, otherTitle: { flex: 1, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: '#334155' }, otherHeadingEnd: { flexDirection: 'row', alignItems: 'center', gap: 8 }, count: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18, color: '#64748B' }, categoryGroup: { marginTop: 14 }, groupLabel: { marginBottom: 8, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21 }, empty: { paddingVertical: 14, fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18, color: '#64748B' }, syncWarning: { marginBottom: 10, padding: 10, borderRadius: 8, backgroundColor: '#FFF5E8', color: '#89500F', fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18 },
});
