import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FeedState } from '@/components/common/FeedState';
import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AppHeader } from '@/components/layout/AppHeader';
import { FloatingActionButton } from '@/components/layout/FloatingActionButton';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { watchAlerts } from '@/services/alerts';
import { colors, fontFamily, typography } from '@/theme';

const quickActions = [
  { id: 'view-map', label: 'View Map', icon: 'map-outline', tint: '#EAF3FF', iconColor: '#2563EB' },
  { id: 'view-alerts', label: 'View Alerts', icon: 'notifications-outline', tint: '#FDEEEE', iconColor: '#E53935' },
  { id: 'feed', label: 'Feed', icon: 'document-text-outline', tint: '#EAF9EF', iconColor: '#16A34A' },
  { id: 'readiness', label: 'Preparedness', icon: 'shield-checkmark-outline', tint: '#EAF5EA', iconColor: '#2E7D32' },
];

type HomeAlert = {
  id: string;
  title: string;
  description: string;
  meta: string;
  accent: string;
  icon: string;
  iconColor: string;
};

export default function HomeTabScreen() {
  const [alerts, setAlerts] = useState<HomeAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const latestAlert = alerts[0];

  useEffect(() => {
    return watchAlerts((items) => {
    setLoading(false);
    setAlerts(items.slice(0, 3).map((alert) => ({
      id: alert.id,
      title: alert.title,
      description: alert.description,
      meta: `${alert.source} • ${alert.timestamp}`,
      accent: alert.category === 'Critical' ? '#F9D9D5' : alert.category === 'Weather' ? '#F7E2CE' : '#DDEFD8',
      icon: alert.category === 'Critical' ? 'alert-circle-outline' : alert.category === 'Weather' ? 'rainy-outline' : 'megaphone-outline',
      iconColor: alert.category === 'Critical' ? '#DC2626' : alert.category === 'Weather' ? '#D97706' : '#2E7D32',
    })));
  }, () => { setLoading(false); setError(true); });
  }, [attempt]);

  return (
    <ScreenContainer
      header={<AppHeader />}
      scrollable
      contentContainerStyle={styles.scrollContent}
      backgroundColor="#F3F6F9"
      floatingActionButton={
        <FloatingActionButton
          icon={<Ionicons name="megaphone" size={28} color={colors.primary} />}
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
            <Text style={styles.bannerTitle}>{loading ? 'Checking advisories' : error ? 'Alerts unavailable' : latestAlert?.title ?? 'No Active Alert'}</Text>
            <Text style={styles.bannerSubtitle}>{error ? 'Check your connection to view current advisories.' : latestAlert?.description ?? 'Latest advisories will appear here.'}</Text>
            <Text style={styles.bannerMeta}>{loading ? 'Connecting…' : error ? 'Connection interrupted' : latestAlert?.meta ?? 'Stay prepared and check back for updates'}</Text>
          </View>
        </View>
      </BaseCard>

      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Latest Alerts</Text>
        <Pressable accessibilityRole="button" style={styles.viewAllButton} onPress={() => router.push('/alerts')}>
          <Text style={styles.viewAll}>View All</Text>
        </Pressable>
      </View>

      {loading || error || alerts.length === 0 ? (
        <View style={styles.feedState}><FeedState loading={loading} error={error} onRetry={() => { setLoading(true); setError(false); setAttempt(value => value + 1); }} /></View>
      ) : alerts.map((alert) => (
        <Pressable key={alert.id} accessibilityRole="button" accessibilityLabel={alert.title} onPress={() => router.push({ pathname: '/alert-details', params: { alertId: alert.id } })} style={({ pressed }) => pressed && { opacity: 0.75 }}><BaseCard style={[styles.alertItem, { backgroundColor: alert.accent }]} backgroundColor={alert.accent}>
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
        </BaseCard></Pressable>
      ))}

      <Text style={styles.sectionTitle}>Quick Actions</Text>

      <View style={styles.quickGrid}>
        {quickActions.map((action) => (
          <Pressable accessibilityRole="button" key={action.id} onPress={() => {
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
  feedState: { marginHorizontal: 18, marginBottom: 16 },
  viewAllButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  scrollContent: {
    paddingHorizontal: 0,
    paddingTop: 8,
    paddingBottom: 100,
    width: '100%', maxWidth: 640, alignSelf: 'center',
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
