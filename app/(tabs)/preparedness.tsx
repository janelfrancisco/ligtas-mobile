import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

type PhaseId = 'before' | 'during' | 'after';

type GuideItem = {
  title: string;
  description: string;
};

type ManualPhase = {
  id: PhaseId;
  tab: string;
  label: string;
  cardTitle: string;
  previewItems: string[];
  title: string;
  section: string;
  items: GuideItem[];
  tipLabel: string;
  tip: string;
  button: string;
};

const manualPhases: ManualPhase[] = [
  {
    id: 'before',
    tab: 'BEFORE',
    label: 'BEFORE A FLOOD',
    cardTitle: 'Before a Flood',
    previewItems: ['Protect electrical equipment', 'Know evacuation routes', 'Prepare an emergency go-bag'],
    title: 'Bago ang Baha',
    section: 'Paghahanda',
    items: [
      { title: 'Protektahan ang mga Kagamitan', description: 'Ilipat sa mas mataas na lugar ang mga appliances, socket, at circuit breaker upang maiwasan ang pagkasira.' },
      { title: 'Alamin ang mga Ruta ng Paglikas', description: 'Alamin ang pangunahing evacuation route at mga alternatibong daan papunta sa ligtas na lugar.' },
      { title: 'Maghanda ng Emergency Go-Bag', description: 'Maghanda ng sapat na pagkain, tubig, flashlight, first aid kit, at iba pang mahahalagang gamit.' },
      { title: 'Protektahan ang Mahahalagang Dokumento', description: 'Itago ang mga ID, sertipiko, at mahahalagang dokumento sa waterproof na lalagyan o digital storage.' },
    ],
    tipLabel: 'Tip',
    tip: 'Ang maagang paghahanda ay nakababawas sa panganib. Huwag hintaying lumala ang sitwasyon bago maghanda.',
    button: 'Next: During a Flood →',
  },
  {
    id: 'during',
    tab: 'DURING',
    label: 'DURING A FLOOD',
    cardTitle: 'During a Flood',
    previewItems: ['Move to higher ground', 'Avoid floodwater', 'Stay informed'],
    title: 'Habang may Baha',
    section: 'Kaligtasan',
    items: [
      { title: 'Pumunta sa Mas Mataas na Lugar', description: 'Agad na pumunta sa mas mataas at ligtas na lugar kung may posibilidad ng mabilis na pagtaas ng tubig.' },
      { title: 'Iwasan ang Tubig-Baha', description: 'Huwag lumusong, lumangoy, o magmaneho sa tubig-baha. Maaaring may malakas na agos o nakatagong panganib.' },
      { title: 'Manatiling Nakaalam', description: 'Makinig sa mga opisyal na abiso at regular na tingnan ang mga update tungkol sa baha at paglikas.' },
      { title: 'Lumikas Kung Kailangan', description: 'Kung inabisuhan na lumikas, gawin ito agad at sundin ang itinakdang evacuation route.' },
    ],
    tipLabel: 'Pro Tip',
    tip: 'Anim na pulgada lamang ng mabilis na agos ng tubig ay maaaring makapagpatumba ng isang tao. Huwag kailanman tumawid sa rumaragasang tubig.',
    button: 'Next: After a Flood →',
  },
  {
    id: 'after',
    tab: 'AFTER',
    label: 'AFTER A FLOOD',
    cardTitle: 'After a Flood',
    previewItems: ['Wait for official clearance', 'Avoid floodwater', 'Check for damage'],
    title: 'Pagkatapos ng Baha',
    section: 'Pagbangon',
    items: [
      { title: 'Maghintay ng Opisyal na Abiso', description: 'Huwag bumalik sa inyong tahanan hangga\'t hindi sinasabing ligtas na ito ng mga awtoridad.' },
      { title: 'Iwasan ang Tubig-Baha', description: 'Maaaring marumi o may nakatagong panganib ang tubig-baha. Iwasang hawakan o lusungin ito.' },
      { title: 'Suriin ang Pinsala', description: 'Suriin ang bahay para sa pinsala sa istruktura, kuryente, gas, at iba pang posibleng panganib.' },
      { title: 'Linisin at Magdisimpekta', description: 'Magsuot ng protective gear at linisin at disimpektahin ang mga lugar na naapektuhan ng baha.' },
    ],
    tipLabel: 'Pro Tip',
    tip: 'Ang tubig-baha ay maaaring maglaman ng mapanganib na mikrobyo at kemikal. Kung hindi ka sigurado na ligtas ito, huwag itong hawakan.',
    button: '✓ Complete Guide',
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

const hotlines = [
  { name: 'MDRRMO', number: '0917-XXX-XXXX', emergency: true },
  { name: 'BFP (FIRE)', number: '911', emergency: true },
  { name: 'PNP (POLICE)', number: '117', emergency: true },
  { name: 'AMBULANCE', number: '911', emergency: true },
  { name: 'RED CROSS', number: '143', emergency: false },
];

export default function PreparednessTabScreen() {
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [activePhase, setActivePhase] = useState<PhaseId>('before');
  const [isChecklistOpen, setIsChecklistOpen] = useState(false);
  const [checkedItems, setCheckedItems] = useState<number[]>([]);
  const [expandedCategories, setExpandedCategories] = useState<string[]>([]);

  const toggleChecklistItem = (index: number) => {
    setCheckedItems((current) => current.includes(index)
      ? current.filter((item) => item !== index)
      : [...current, index]);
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
      <Text style={styles.introduction}>Stay ready for any situation with helpful guides and essential supplies.</Text>

      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Ionicons name="book-outline" size={22} color="#0755A4" />
          <Text style={styles.sectionTitle}>Flood Safety Manual</Text>
        </View>
        <View style={styles.phaseBadge}><Text style={styles.phaseBadgeText}>3 Phases</Text></View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.manualCards}>
        {manualPhases.map((phase, index) => (
          <Pressable key={phase.id} style={styles.manualCard} onPress={() => { setActivePhase(phase.id); setIsManualOpen(true); }}>
            <View style={styles.manualIllustration}>
              <View style={styles.cardPhaseBadge}><Text style={styles.cardPhaseBadgeText}>PHASE {String(index + 1).padStart(2, '0')}</Text></View>
              <Ionicons name={index === 0 ? 'shield-checkmark-outline' : index === 1 ? 'warning-outline' : 'home-outline'} size={72} color="#0755A4" />
              <Text style={styles.illustrationLabel}>{phase.label}</Text>
            </View>
            <View style={styles.manualCardBody}>
              <Text style={styles.manualCardTitle}>{phase.cardTitle}</Text>
              {phase.previewItems.map((item) => (
                <View key={item} style={styles.cardGuideRow}>
                  <Ionicons name="checkmark-circle-outline" size={16} color={colors.primary} />
                  <Text style={styles.cardGuideText}>{item}</Text>
                </View>
              ))}
              <View style={styles.learnMoreButton}><Text style={styles.learnMoreText}>LEARN MORE</Text><Ionicons name="arrow-forward" size={15} color="#0755A4" /></View>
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
      <View style={styles.hotlineList}>
        {hotlines.map((hotline) => (
          <View key={hotline.name} style={[styles.hotlineCard, hotline.emergency ? styles.emergencyHotline : styles.redCrossHotline]}>
            <View><Text style={[styles.hotlineName, hotline.emergency ? styles.emergencyText : styles.redCrossText]}>{hotline.name}</Text><Text style={[styles.hotlineNumber, hotline.emergency ? styles.emergencyText : styles.redCrossText]}>{hotline.number}</Text></View>
            <Pressable style={[styles.callButton, hotline.emergency ? styles.emergencyCall : styles.redCrossCall]} onPress={() => Linking.openURL(`tel:${hotline.number.replace(/[^+\d]/g, '')}`)} accessibilityLabel={`Call ${hotline.name}`}><Ionicons name="call" size={18} color="#FFFFFF" /></Pressable>
          </View>
        ))}
      </View>

      <View style={styles.safetyImage}>
        <Ionicons name="umbrella-outline" size={50} color="#0755A4" />
        <Text style={styles.safetyCaption}>Preparedness is the best protection.</Text>
      </View>
    </ScreenContainer>
  );
}

function FloodSafetyManual({ activePhase, onBack, onSelectPhase }: { activePhase: PhaseId; onBack: () => void; onSelectPhase: (phase: PhaseId) => void }) {
  const phase = manualPhases.find((item) => item.id === activePhase) ?? manualPhases[0];
  const phaseIndex = manualPhases.findIndex((item) => item.id === activePhase);
  const nextPhase = manualPhases[phaseIndex + 1];

  return (
    <ScreenContainer header={<AppHeader />} scrollable contentContainerStyle={styles.manualContent} backgroundColor={colors.background.default}>
      <Pressable style={styles.backButton} onPress={onBack}><Ionicons name="arrow-back" size={22} color={colors.text.primary} /><Text style={styles.backText}>Flood Safety Manual</Text></Pressable>
      <View style={styles.tabs}>{manualPhases.map((item) => <Pressable key={item.id} style={[styles.tab, activePhase === item.id && styles.tabActive]} onPress={() => onSelectPhase(item.id)}><Text style={[styles.tabText, activePhase === item.id && styles.tabTextActive]}>{item.tab}</Text></Pressable>)}</View>
      <Text style={styles.manualTitle}>{phase.title}</Text>
      <Text style={styles.manualSectionTitle}>{phase.section}</Text>
      <View style={styles.guideList}>{phase.items.map((item, index) => <View key={item.title} style={styles.guideItem}><View style={styles.guideNumber}><Text style={styles.guideNumberText}>{index + 1}</Text></View><View style={styles.guideBody}><Text style={styles.guideTitle}>{item.title}</Text><Text style={styles.guideDescription}>{item.description}</Text></View></View>)}</View>
      <View style={styles.tipCard}><Ionicons name="bulb-outline" size={22} color="#A16207" /><View style={styles.tipBody}><Text style={styles.tipLabel}>{phase.tipLabel}</Text><Text style={styles.tipText}>{phase.tip}</Text></View></View>
      <Pressable style={styles.nextButton} onPress={() => nextPhase ? onSelectPhase(nextPhase.id) : onBack()}><Text style={styles.nextButtonText}>{phase.button}</Text></Pressable>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: spacing.xl, backgroundColor: '#F8FAFC' },
  pageTitle: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 21, lineHeight: 28, color: colors.text.primary, marginTop: 2 },
  introduction: { ...typography.styles.caption, fontSize: 15, lineHeight: 22, color: colors.text.secondary, marginTop: 5, marginBottom: 22 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 24, color: colors.text.primary },
  phaseBadge: { backgroundColor: '#DBEAFE', borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 5 }, phaseBadgeText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 17, color: '#2563EB' },
  manualCards: { gap: 14, paddingRight: 18, marginBottom: 26 }, manualCard: { width: 264, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  manualIllustration: { height: 125, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DCEBF0' }, cardPhaseBadge: { position: 'absolute', top: 10, left: 12, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.full, backgroundColor: '#0755A4' }, cardPhaseBadgeText: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 11, lineHeight: 14, color: '#FFFFFF' }, illustrationLabel: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 15, color: '#0755A4', marginTop: 1 },
  manualCardBody: { padding: 16 }, manualCardTitle: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 17, lineHeight: 23, color: colors.text.primary, marginBottom: 12 }, cardGuideRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginBottom: 10 }, cardGuideText: { ...typography.styles.caption, fontSize: 13, lineHeight: 18, color: colors.text.secondary, flex: 1 }, learnMoreButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, marginTop: 6, borderRadius: radius.md, backgroundColor: '#E5E7EB' }, learnMoreText: { ...typography.styles.caption, fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 19, color: '#0755A4' },
  checklistCard: { borderRadius: radius.lg, backgroundColor: '#FFFFFF', padding: 18, marginBottom: 24, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 }, checklistHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 }, bagIcon: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E7F0FA' }, checklistHeading: { flex: 1 }, checklistTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary }, checklistSubtitle: { ...typography.styles.caption, fontSize: 13, lineHeight: 18, color: colors.text.secondary }, counter: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full, backgroundColor: '#E6F0FF' }, counterText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 17, color: '#0755A4' }, checklistItems: { paddingTop: 18, gap: 10 }, categoryGroup: { borderTopWidth: 1, borderTopColor: '#E5E7EB', paddingTop: 10 }, categoryHeader: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, categoryTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: '#0755A4' }, checklistItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 7, paddingLeft: 10 }, checkbox: { width: 19, height: 19, borderRadius: 5, borderWidth: 1.5, borderColor: '#9DBDE7', alignItems: 'center', justifyContent: 'center' }, checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary }, checklistItemText: { ...typography.styles.caption, fontSize: 15, lineHeight: 21, color: colors.text.primary, flex: 1 },
  hotlineHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 11 }, hotlineList: { gap: 9 }, hotlineCard: { minHeight: 62, borderWidth: 1, borderRadius: radius.md, paddingLeft: 13, paddingRight: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, emergencyHotline: { backgroundColor: '#FEF0F0', borderColor: '#FECACA' }, redCrossHotline: { backgroundColor: '#F1F5F9', borderColor: '#CBD5E1' }, hotlineName: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 13, lineHeight: 17 }, hotlineNumber: { ...typography.styles.body, fontFamily: fontFamily.medium, fontSize: 16, lineHeight: 21, marginTop: 1 }, emergencyText: { color: '#C81E1E' }, redCrossText: { color: '#334155' }, callButton: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' }, emergencyCall: { backgroundColor: '#C81E1E' }, redCrossCall: { backgroundColor: '#0755A4' },
  safetyImage: { minHeight: 125, marginTop: 27, borderRadius: radius.lg, backgroundColor: '#DCEBF0', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }, safetyCaption: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 21, color: '#0755A4', textAlign: 'center', marginTop: 10 },
  manualContent: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 34, backgroundColor: '#F8FAFC' }, backButton: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 }, backText: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 23, color: colors.text.primary }, tabs: { flexDirection: 'row', borderRadius: radius.md, backgroundColor: '#E7EEF7', padding: 4, marginBottom: 26 }, tab: { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: 6 }, tabActive: { backgroundColor: colors.primary }, tabText: { ...typography.styles.caption, fontFamily: fontFamily.semibold, fontSize: 12, lineHeight: 16, color: '#4B5563', includeFontPadding: false }, tabTextActive: { color: '#FFFFFF' }, manualTitle: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 26, lineHeight: 33, color: colors.text.primary, marginBottom: 9 }, manualSectionTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 18, lineHeight: 24, color: '#0755A4', marginBottom: 18 }, guideList: { gap: 16 }, guideItem: { flexDirection: 'row', gap: 12, borderRadius: radius.md, padding: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }, guideNumber: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DBEAFE' }, guideNumberText: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 13, lineHeight: 17, color: '#0755A4' }, guideBody: { flex: 1 }, guideTitle: { ...typography.styles.body, fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22, color: colors.text.primary, marginBottom: 5 }, guideDescription: { ...typography.styles.caption, fontSize: 14, lineHeight: 21, color: colors.text.secondary }, tipCard: { flexDirection: 'row', gap: 10, padding: 16, marginTop: 22, borderRadius: radius.md, backgroundColor: '#FEF3C7' }, tipBody: { flex: 1 }, tipLabel: { ...typography.styles.caption, fontFamily: fontFamily.bold, fontSize: 14, lineHeight: 19, color: '#92400E', marginBottom: 5 }, tipText: { ...typography.styles.caption, fontSize: 14, lineHeight: 21, color: '#78350F' }, nextButton: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 16, marginTop: 24 }, nextButtonText: { ...typography.styles.button, fontSize: 15, lineHeight: 21, color: '#FFFFFF' },
});
