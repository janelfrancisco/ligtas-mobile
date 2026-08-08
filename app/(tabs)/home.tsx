import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { BaseCard } from '@/components/cards/BaseCard';
import { AppHeader } from '@/components/layout/AppHeader';
import { FloatingActionButton } from '@/components/layout/FloatingActionButton';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { colors, fontFamily, typography } from '@/theme';

const alerts = [
  {
    id: '1',
    title: 'Heavy Rainfall Warning',
    description: 'Heavy to intense rainfall expected within the next 3 hours. Possible flooding in low-lying areas.',
    meta: 'PAGASA • 13 hours ago',
    accent: '#F7E2CE',
    icon: 'rainy-outline',
    iconColor: '#D97706',
  },
  {
    id: '2',
    title: 'Evacuation Notice - Barangay San Roque',
    description: 'Mandatory evacuation for all residents near the riverbanks. Proceed to San Roque...',
    meta: 'MDRRMO • 13 hours ago',
    accent: '#F9D9D5',
    icon: 'alert-circle-outline',
    iconColor: '#DC2626',
  },
  {
    id: '3',
    title: 'Thunderstorm Advisory',
    description: 'Moderate to heavy rainfall with lightning and strong winds are expected.',
    meta: 'PAGASA • 14 hours ago',
    accent: '#DDEFD8',
    icon: 'flash-outline',
    iconColor: '#2E7D32',
  },
];

const quickActions = [
  { id: 'view-map', label: 'View Map', icon: 'map-outline', tint: '#EAF3FF', iconColor: '#2563EB' },
  { id: 'view-alerts', label: 'View Alerts', icon: 'notifications-outline', tint: '#FDEEEE', iconColor: '#E53935' },
  { id: 'feed', label: 'Feed', icon: 'document-text-outline', tint: '#EAF9EF', iconColor: '#16A34A' },
  { id: 'readiness', label: 'Preparedness', icon: 'shield-checkmark-outline', tint: '#EAF5EA', iconColor: '#2E7D32' },
];

export default function HomeTabScreen() {
  return (
    <ScreenContainer
      header={<AppHeader />}
      scrollable
      contentContainerStyle={styles.scrollContent}
      backgroundColor="#F3F6F9"
      floatingActionButton={
        <FloatingActionButton
          icon={<Ionicons name="document-text-outline" size={28} color={colors.primary} />}
          onPress={() => router.push({ pathname: '/reports', params: { tab: 'submit' } })}
          bottom={76}
          right={20}
        />
      }
    >
      <BaseCard style={styles.alertBanner} backgroundColor={colors.primary}>
        <View style={styles.bannerRow}>
          <View style={styles.bannerIconCircle}>
            <Ionicons name="rainy-outline" size={28} color={colors.primary} />
          </View>

          <View style={styles.bannerCopy}>
            <Text style={styles.bannerTitle}>Heavy Rainfall Detected</Text>
            <Text style={styles.bannerSubtitle}>Advisory: Possible flooding in low-lying areas</Text>
            <Text style={styles.bannerMeta}>Updated: 3:45 PM</Text>
          </View>
        </View>
      </BaseCard>

      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Latest Alerts</Text>
        <Pressable onPress={() => {}}>
          <Text style={styles.viewAll}>View All</Text>
        </Pressable>
      </View>

      {alerts.map((alert) => (
        <BaseCard key={alert.id} style={[styles.alertItem, { backgroundColor: alert.accent }]} backgroundColor={alert.accent}>
          <View style={styles.alertItemHeader}>
            <View style={[styles.alertIconCircle, { backgroundColor: `${alert.iconColor}1A` }]}>
              <Ionicons name={alert.icon as any} size={22} color={alert.iconColor} />
            </View>

            <View style={styles.alertTextContainer}>
              <Text style={styles.alertTitle}>{alert.title}</Text>
              <Text style={styles.alertDescription}>{alert.description}</Text>
              <Text style={styles.alertMeta}>{alert.meta}</Text>
            </View>
          </View>
        </BaseCard>
      ))}

      <Text style={styles.sectionTitle}>Quick Actions</Text>

      <View style={styles.quickGrid}>
        {quickActions.map((action) => (
          <Pressable key={action.id} onPress={() => {
            if (action.id === 'view-map') router.push('/map');
            if (action.id === 'view-alerts') router.push('/alerts');
            if (action.id === 'feed') router.push({ pathname: '/reports', params: { tab: 'feed' } });
            if (action.id === 'readiness') router.push('/preparedness');
          }} style={styles.quickActionCardWrapper}>
            <BaseCard style={styles.quickActionCard} backgroundColor={colors.surface.default}>
              <View style={[styles.quickActionIcon, { backgroundColor: action.tint }]}>
                <Ionicons name={action.icon as any} size={28} color={action.iconColor} />
              </View>
              <Text style={styles.quickActionText}>{action.label}</Text>
            </BaseCard>
          </Pressable>
        ))}
      </View>

      <BaseCard style={styles.tipCard} backgroundColor={'#F9EFC5'}>
        <View style={styles.tipRow}>
          <View style={styles.tipIconWrap}>
            <Ionicons name="information-circle-outline" size={20} color="#A16207" />
          </View>

          <View style={styles.tipContent}>
            <Text style={styles.tipTitle}>Safety Tip</Text>
            <Text style={styles.tipText}>Always keep an emergency kit ready with enough food and water for 3 days.</Text>
          </View>
        </View>
      </BaseCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 0,
    paddingTop: 8,
    paddingBottom: 12,
  },
  alertBanner: {
    marginHorizontal: 18,
    paddingVertical: 18,
    paddingHorizontal: 18,
    marginBottom: 16,
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bannerIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#EAF3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerCopy: {
    flex: 1,
    marginLeft: 12,
  },
  bannerTitle: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 20,
    lineHeight: 30,
    color: colors.text.inverse,
    marginBottom: 4,
  },
  bannerSubtitle: {
    ...typography.styles.body,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    color: '#E6F0FF',
    marginBottom: 6,
  },
  bannerMeta: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: '#DCEBFF',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 18,
    marginBottom: 10,
    marginLeft: 1,
  },
  sectionTitle: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    fontSize: 22,
    lineHeight: 32,
    color: colors.text.primary,
    marginTop: 8,
    marginBottom: 12,
    marginLeft: 23,
  },
  viewAll: {
    ...typography.styles.body,
    fontFamily: fontFamily.medium,
    color: colors.primary,
  },
  alertItem: {
    marginHorizontal: 18,
    marginBottom: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#F2D7CA',
  },
  alertItemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  alertIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 4,
  },
  alertTextContainer: {
    flex: 1,
  },
  alertTitle: {
    ...typography.styles.body,
    fontFamily: fontFamily.semibold,
    color: colors.text.primary,
    marginBottom: 6,
  },
  alertDescription: {
    ...typography.styles.caption,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text.primary,
    lineHeight: 18,
    marginBottom: 8,
  },
  alertMeta: {
    ...typography.styles.caption,
    fontFamily: fontFamily.medium,
    color: colors.text.secondary,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginHorizontal: 18,
    marginBottom: 18,
  },
  quickActionCardWrapper: {
    width: '48%',
    marginBottom: 12,
  },
  quickActionCard: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 100,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingVertical: 18,
    paddingHorizontal: 12,
  },
  quickActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  quickActionText: {
    ...typography.styles.body,
    fontFamily: fontFamily.medium,
    color: colors.text.primary,
    textAlign: 'center',
  },
  tipCard: {
    marginHorizontal: 18,
    borderWidth: 1,
    borderColor: '#F2D998',
    marginBottom: 28,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tipIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F4E9B5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  tipContent: {
    flex: 1,
  },
  tipTitle: {
    ...typography.styles.body,
    fontFamily: fontFamily.bold,
    color: '#A16207',
    marginBottom: 2,
  },
  tipText: {
    ...typography.styles.caption,
    fontSize: 14,
    fontFamily: fontFamily.regular,
    color: '#7C5C0A',
    lineHeight: 18,
  },
});
