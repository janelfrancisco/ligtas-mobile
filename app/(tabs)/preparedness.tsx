import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '@/services/firebase';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { floodSafetyGuidance } from '@/constants/floodSafetyGuidance';
import { OFFLINE_EMERGENCY_HOTLINES } from '@/constants/emergencyHotlines';
import { watchSavedContacts } from '@/services/operationalCache';
import type { EmergencyContact } from '@/services/emergency';
import {
  Linking,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type PhaseId = 'before' | 'during' | 'after';

const guideIcons = {
  before: ['radio-outline', 'clipboard-outline', 'people-outline', 'home-outline', 'power-outline', 'paw-outline', 'walk-outline'],
  during: ['home-outline', 'flash-off-outline', 'boat-outline', 'water-outline', 'car-outline'],
  after: ['home-outline', 'call-outline', 'flash-outline', 'construct-outline', 'restaurant-outline', 'trash-bin-outline'],
} as const;

const manualImages = {
  before: require('../../assets/images/flood-safety/before-flood.jpg'),
  during: require('../../assets/images/flood-safety/during-flood.jpg'),
  after: require('../../assets/images/flood-safety/after-flood.jpg'),
};

type ManualPhase = {
  id: PhaseId;
  tab: string;
  label: string;
  cardTitle: string;
  previewItems: string[];
  title: string;
};

const manualPhases: ManualPhase[] = [
  {
    id: 'before',
    tab: 'BEFORE',
    label: 'BEFORE A FLOOD',
    cardTitle: 'Before a Flood',
    previewItems: ['Prepare your home', 'Plan where to go', 'Pack emergency supplies'],
    title: 'Before a Flood',
  },
  {
    id: 'during',
    tab: 'DURING',
    label: 'DURING A FLOOD',
    cardTitle: 'During a Flood',
    previewItems: ['Move to higher ground', 'Avoid floodwater', 'Follow weather updates'],
    title: 'During a Flood',
  },
  {
    id: 'after',
    tab: 'AFTER',
    label: 'AFTER A FLOOD',
    cardTitle: 'After a Flood',
    previewItems: ['Wait until it is safe to return', 'Check your home', 'Clean up safely'],
    title: 'After a Flood',
  },
];

const goBagCategories = [
  { id: 'water-food', title: 'Water & Food', items: ['Drinking Water', 'Non-Perishable Food', 'Water Purification Tablets'] },
  { id: 'health', title: 'Health & First Aid', items: ['First Aid Kit', 'Essential Medicines', 'Hygiene Kit', 'Face Masks'] },
  { id: 'emergency', title: 'Emergency & Communication', items: ['Flashlight', 'Extra Batteries', 'Power Bank', 'Charging Cable', 'Whistle', 'Battery-Powered Radio'] },
  { id: 'documents', title: 'Important Documents & Money', items: ['IDs / Important Documents', 'Emergency Contact List', 'Cash'] },
  { id: 'clothing', title: 'Clothing & Shelter', items: ['Extra Clothes', 'Underwear', 'Raincoat', 'Blanket', 'Extra Shoes'] },
  { id: 'other', title: 'Other Essentials', items: ['Multi-purpose Tool', 'Waterproof Bag', 'Ziplock Bags', 'Duct Tape'] },
];

export default function PreparednessTabScreen() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [contacts, setContacts] = useState<EmergencyContact[]>(OFFLINE_EMERGENCY_HOTLINES);
  const [contactError, setContactError] = useState('');
  const [checklistReady, setChecklistReady] = useState(false);
  const checklistKey = `ligtas:go-bag:${user?.id ?? 'guest'}`;
  const hotlines = contacts.filter((contact) => !contact.barangayId || contact.barangayId === user?.barangayId)
    .map((contact) => ({ ...contact, emergency: contact.type.toLowerCase() !== 'support' }));
  useEffect(() => watchSavedContacts(
    (syncedContacts) => setContacts(syncedContacts.length ? syncedContacts : OFFLINE_EMERGENCY_HOTLINES),
    () => setContactError('Unable to refresh contacts. Showing saved numbers.'),
  ), []);
  useEffect(() => {
    let active = true;
    let live = false;
    setCheckedItems([]);
    setChecklistReady(false);
    void AsyncStorage.getItem(checklistKey).then((value) => {
      if (active && !live) { setCheckedItems(value ? JSON.parse(value) : []); setChecklistReady(true); }
    }).catch(() => { if (active) setChecklistReady(true); });
    const stop = user?.id ? onSnapshot(doc(db, 'users', user.id), (snapshot) => {
      const items = snapshot.data()?.preparednessChecklist;
      if (!Array.isArray(items)) return;
      live = true; setCheckedItems(items); setChecklistReady(true);
      void AsyncStorage.setItem(checklistKey, JSON.stringify(items)).catch(() => undefined);
    }, () => undefined) : undefined;
    return () => { active = false; stop?.(); };
  }, [checklistKey, user?.id]);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [activePhase, setActivePhase] = useState<PhaseId>('before');
  const [isChecklistOpen, setIsChecklistOpen] = useState(false);
  const [checkedItems, setCheckedItems] = useState<number[]>([]);
  const [expandedCategories, setExpandedCategories] = useState<string[]>([]);

  const toggleChecklistItem = (index: number) => {
    if (!checklistReady) return;
    const next = checkedItems.includes(index) ? checkedItems.filter((item) => item !== index) : [...checkedItems, index];
    setCheckedItems(next);
    void AsyncStorage.setItem(checklistKey, JSON.stringify(next)).catch(() => Alert.alert(t('Not saved'), t('Unable to save the checklist on this device.')));
    if (user?.id) void updateDoc(doc(db, 'users', user.id), { preparednessChecklist: next }).catch(() => undefined);
  };

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories((current) => current.includes(categoryId)
      ? current.filter((id) => id !== categoryId)
      : [...current, categoryId]);
  };

  if (isManualOpen) {
    return (
      <FloodSafetyManual
        activePhase={activePhase}
        onBack={() => setIsManualOpen(false)}
        onSelectPhase={setActivePhase}
      />
    );
  }

  return (
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.content} backgroundColor={colors.background.default}>
      <Text style={styles.pageTitle}>Preparedness</Text>
      <Text style={styles.introduction}>Stay ready for any emergency.</Text>

      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Ionicons name="book-outline" size={22} color="#0755A4" />
          <Text style={styles.sectionTitle}>Flood Safety Manual</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.manualCarousel} contentContainerStyle={styles.manualCards}>
        {manualPhases.map((phase) => (
          <Pressable key={phase.id} style={styles.manualCard} onPress={() => { setActivePhase(phase.id); setIsManualOpen(true); }}>
            <View style={[styles.manualIllustration, styles.manualImageContainer]}>
              <Image source={manualImages[phase.id]} style={styles.manualImage} resizeMode="contain" accessibilityLabel={phase.label} />
            </View>
            <View style={styles.manualCardBody}>
              <Text style={styles.manualCardTitle}>{phase.cardTitle}</Text>
              {phase.previewItems.map((item) => (
                <View key={item} style={styles.cardGuideRow}>
                  <Ionicons name="checkmark-circle-outline" size={16} color={colors.primary} />
                  <Text style={styles.cardGuideText}>{item}</Text>
                </View>
              ))}
              <View style={styles.learnMoreButton}><Text style={styles.learnMoreText}>Read</Text></View>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.checklistCard}>
        <Pressable style={styles.checklistHeader} onPress={() => setIsChecklistOpen((open) => !open)}>
          <View style={styles.bagIcon}><Ionicons name="briefcase" size={20} color="#0755A4" /></View>
          <View style={styles.checklistHeading}><Text style={styles.checklistTitle}>Go-Bag Checklist</Text><Text style={styles.checklistSubtitle}>Essential emergency supplies</Text></View>
          <View style={styles.counter}><Text style={styles.counterText}>{checkedItems.length}/25</Text></View>
          <Ionicons name={isChecklistOpen ? 'chevron-up' : 'chevron-down'} size={19} color="#0755A4" />
        </Pressable>
        {isChecklistOpen ? (
          <View style={styles.checklistItems}>
            {goBagCategories.map((category, categoryIndex) => {
              const isExpanded = expandedCategories.includes(category.id);
              const itemOffset = goBagCategories.slice(0, categoryIndex).reduce((total, current) => total + current.items.length, 0);

              return (
                <View key={category.id} style={styles.categoryGroup}>
                  <Pressable style={styles.categoryHeader} onPress={() => toggleCategory(category.id)} accessibilityRole="button" accessibilityState={{ expanded: isExpanded }}>
                    <Text style={styles.categoryTitle}>{category.title}</Text>
                    <Ionicons name={isExpanded ? 'chevron-up' : 'chevron-down'} size={19} color="#0755A4" />
                  </Pressable>
                  {isExpanded ? category.items.map((item, itemIndex) => {
                    const index = itemOffset + itemIndex;
                    const isChecked = checkedItems.includes(index);
                    return <Pressable key={item} style={styles.checklistItem} onPress={() => toggleChecklistItem(index)} accessibilityRole="checkbox" accessibilityState={{ checked: isChecked }}>
                      <View style={[styles.checkbox, isChecked && styles.checkboxChecked]}>{isChecked ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}</View>
                      <Text style={styles.checklistItemText}>{item}</Text>
                    </Pressable>;
                  }) : null}
                </View>
              );
            })}
          </View>
        ) : null}
      </View>

      <View style={styles.hotlineHeader}><Ionicons name="call-outline" size={19} color="#C81E1E" /><Text style={styles.sectionTitle}>Emergency Hotlines</Text></View>
      {contactError ? <Text style={styles.introduction}>{contactError}</Text> : null}
      {!hotlines.length ? <Text style={styles.introduction}>No saved emergency contacts available.</Text> : null}
      <View style={styles.hotlineList}>
        {hotlines.map((hotline) => (
          <View key={hotline.name} style={[styles.hotlineCard, hotline.emergency ? styles.emergencyHotline : styles.redCrossHotline]}>
            <View><Text style={[styles.hotlineName, hotline.emergency ? styles.emergencyText : styles.redCrossText]}>{hotline.name}</Text><Text style={[styles.hotlineNumber, hotline.emergency ? styles.emergencyText : styles.redCrossText]}>{hotline.number}</Text></View>
            <Pressable style={[styles.callButton, hotline.emergency ? styles.emergencyCall : styles.redCrossCall]} onPress={() => Linking.openURL(`tel:${hotline.number.replace(/[^+\d]/g, '')}`).catch(() => Alert.alert(t('Unable to open phone'), t('Dial the displayed number using your phone.')))} accessibilityLabel={t(`Call ${hotline.name}`)}><Ionicons name="call" size={18} color="#FFFFFF" /></Pressable>
          </View>
        ))}
      </View>

      <View style={styles.safetyImage}>
        <Image source={require('../../assets/images/flood-safety/preparedness-background.jpg')} style={styles.safetyFullImage} resizeMode="contain" accessible={false} />
        <View style={styles.safetyCaptionBar}><Text style={styles.safetyCaption}>Preparedness is the best protection.</Text></View>
      </View>
    </ScreenContainer>
  );
}

function FloodSafetyManual({ activePhase, onBack, onSelectPhase }: { activePhase: PhaseId; onBack: () => void; onSelectPhase: (phase: PhaseId) => void }) {
  const { language } = useLanguage();
  const guidance = floodSafetyGuidance[activePhase];
  const phase = manualPhases.find((item) => item.id === activePhase) ?? manualPhases[0];
  const phaseIndex = manualPhases.findIndex((item) => item.id === activePhase);
  const nextPhase = manualPhases[phaseIndex + 1];
  const previousPhase = manualPhases[phaseIndex - 1];

  return (
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.manualContent} backgroundColor={colors.background.default}>
      <Pressable style={styles.backButton} onPress={onBack}><Ionicons name="arrow-back" size={22} color={colors.text.primary} /><Text style={styles.backText}>Flood Safety Manual</Text></Pressable>
      <View style={styles.tabs}>{manualPhases.map((item) => <Pressable key={item.id} style={[styles.tab, activePhase === item.id && styles.tabActive]} onPress={() => onSelectPhase(item.id)}><Text style={[styles.tabText, activePhase === item.id && styles.tabTextActive]}>{item.tab}</Text></Pressable>)}</View>
      <Text style={styles.manualTitle}>{phase.title}</Text>
      <Text translate={false} style={styles.manualSectionTitle}>{guidance.heading[language]}</Text>
      <View style={styles.guideList}>{guidance.items.map((item, index) => <View key={item.English} style={styles.guideItem}><View style={styles.guideIcon} accessible={false}><Ionicons name={guideIcons[activePhase][index]} size={24} color="#0755A4" /></View><View style={styles.guideBody}><Text translate={false} style={styles.guideDescription}>{index + 1}. {item[language]}</Text></View></View>)}</View>
      <View style={styles.manualNavigation}>
        {previousPhase ? <Pressable accessibilityRole="button" style={[styles.manualNavButton, styles.manualPrevButton]} onPress={() => onSelectPhase(previousPhase.id)}><Ionicons name="chevron-back" size={16} color={colors.primary} /><Text style={styles.manualPrevText}>Prev</Text></Pressable> : null}
        <Pressable accessibilityRole="button" style={styles.manualNavButton} onPress={() => nextPhase ? onSelectPhase(nextPhase.id) : onBack()}><Text style={styles.manualNavText}>{nextPhase ? 'Next' : 'Done'}</Text>{nextPhase ? <Ionicons name="chevron-forward" size={16} color={colors.text.inverse} /> : null}</Pressable>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  safetyFullImage: { ...StyleSheet.absoluteFill, width: '100%', height: '100%', transform: [{ translateY: 24 }] },
  safetyCaptionBar: { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'rgba(7,55,100,0.88)' },
  manualCarousel: { marginBottom: 32 },
  manualNavigation: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 24 },
  manualNavButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 44, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: colors.primary },
  manualPrevButton: { backgroundColor: '#E7EEF7', marginRight: 'auto' },
  manualNavText: { ...typography.styles.button, fontSize: 14, color: colors.text.inverse },
  manualPrevText: { ...typography.styles.button, fontSize: 14, color: colors.primary },
  guideIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DBEAFE' },
  manualImageContainer: { height: 176, backgroundColor: '#FFFFFF' },
  manualImage: { width: '100%', height: '100%' },
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: spacing.xl, backgroundColor: '#F8FAFC' },
  pageTitle: { ...typography.styles.screenTitle, color: colors.text.primary, marginTop: 2 },
  introduction: { ...typography.styles.caption, fontSize: 15, lineHeight: 22, color: colors.text.secondary, marginTop: 5, marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 24, color: colors.text.primary },
  phaseBadge: { backgroundColor: '#DBEAFE', borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 5 }, phaseBadgeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 17, color: '#2563EB' },
  manualCards: { gap: 14, paddingRight: 18 }, manualCard: { width: 264, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  manualIllustration: { height: 125, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DCEBF0' }, cardPhaseBadge: { position: 'absolute', top: 10, left: 12, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.full, backgroundColor: '#0755A4' }, cardPhaseBadgeText: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 11, lineHeight: 14, color: '#FFFFFF' }, illustrationLabel: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 15, color: '#0755A4', marginTop: 1 },
  manualCardBody: { padding: 16 }, manualCardTitle: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 17, lineHeight: 23, color: colors.text.primary, marginBottom: 12 }, cardGuideRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginBottom: 10 }, cardGuideText: { ...typography.styles.caption, fontSize: 13, lineHeight: 18, color: colors.text.secondary, flex: 1 }, learnMoreButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, marginTop: 6, borderRadius: radius.md, backgroundColor: '#E5E7EB' }, learnMoreText: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 19, color: '#0755A4' },
  checklistCard: { borderRadius: radius.lg, backgroundColor: '#FFFFFF', padding: 18, marginBottom: 32, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 }, checklistHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 }, bagIcon: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E7F0FA' }, checklistHeading: { flex: 1 }, checklistTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary }, checklistSubtitle: { ...typography.styles.caption, fontSize: 13, lineHeight: 18, color: colors.text.secondary }, counter: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full, backgroundColor: '#E6F0FF' }, counterText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 17, color: '#0755A4' }, checklistItems: { paddingTop: 18, gap: 10 }, categoryGroup: { borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 10 }, categoryHeader: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, categoryTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: '#0755A4' }, checklistItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7, paddingLeft: 10 }, checkbox: { width: 19, height: 19, borderRadius: 5, borderWidth: 1.5, borderColor: '#9DBDE7', alignItems: 'center', justifyContent: 'center' }, checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary }, checklistItemText: { ...typography.styles.caption, fontSize: 15, lineHeight: 21, color: colors.text.primary, flex: 1 },
  hotlineHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }, hotlineList: { gap: 10 }, hotlineCard: { minHeight: 62, borderWidth: 1, borderRadius: radius.md, paddingLeft: 13, paddingRight: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, emergencyHotline: { backgroundColor: '#FEF0F0', borderColor: '#FECACA' }, redCrossHotline: { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' }, hotlineName: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 13, lineHeight: 17 }, hotlineNumber: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 16, lineHeight: 21, marginTop: 1 }, emergencyText: { color: '#C81E1E' }, redCrossText: { color: '#334155' }, callButton: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' }, emergencyCall: { backgroundColor: '#C81E1E' }, redCrossCall: { backgroundColor: '#0755A4' },
  safetyImage: { height: 240, marginTop: 32, borderRadius: radius.lg, backgroundColor: '#DCEBF0', justifyContent: 'flex-end', overflow: 'hidden' }, safetyCaption: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: colors.text.inverse, textAlign: 'center' },
  manualContent: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 34, backgroundColor: '#F8FAFC' }, backButton: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 }, backText: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary }, tabs: { flexDirection: 'row', borderRadius: radius.md, backgroundColor: '#E7EEF7', padding: 4, marginBottom: 26 }, tab: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 6 }, tabActive: { backgroundColor: colors.primary }, tabText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 16, color: '#4B5563', includeFontPadding: false }, tabTextActive: { color: '#FFFFFF' }, manualTitle: { ...typography.styles.screenTitle, color: colors.text.primary, marginBottom: 9 }, manualSectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 24, color: '#0755A4', marginBottom: 18 }, guideList: { gap: 16 }, guideItem: { flexDirection: 'row', gap: 12, borderRadius: radius.md, padding: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }, guideNumber: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DBEAFE' }, guideNumberText: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 13, lineHeight: 17, color: '#0755A4' }, guideBody: { flex: 1 }, guideTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.primary, marginBottom: 5 }, guideDescription: { ...typography.styles.caption, fontSize: 14, lineHeight: 21, color: colors.text.secondary }, tipCard: { flexDirection: 'row', gap: 10, padding: 16, marginTop: 22, borderRadius: radius.md, backgroundColor: '#FEF3C7' }, tipBody: { flex: 1 }, tipLabel: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 14, lineHeight: 19, color: '#92400E', marginBottom: 5 }, tipText: { ...typography.styles.caption, fontSize: 14, lineHeight: 21, color: '#78350F' }, nextButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 16, marginTop: 24 }, nextButtonText: { ...typography.styles.button, fontSize: 15, lineHeight: 21, color: '#FFFFFF' },
});
