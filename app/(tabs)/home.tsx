import { ExpandableAlertMessage } from '@/components/alerts/ExpandableAlertMessage';
import { WeatherArtwork } from '@/components/common/WeatherArtwork';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';

import { FeedState } from '@/components/common/FeedState';
import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AppHeader } from '@/components/layout/AppHeader';
import { FloatingActionButton } from '@/components/layout/FloatingActionButton';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { watchAlerts } from '@/services/alerts';
import { describeWeather, readCachedBalagtasWeather, refreshBalagtasWeather, type BalagtasWeather } from '@/services/weather';
import { colors, fontFamily, typography } from '@/theme';

const quickActions = [
  { id: 'view-map', label: 'View Map', icon: 'map-outline', tint: '#EAF3FF', iconColor: '#2563EB' },
  { id: 'view-alerts', label: 'View Alerts', icon: 'notifications-outline', tint: '#FDEEEE', iconColor: '#E53935' },
  { id: 'feed', label: 'Feed', icon: 'document-text-outline', tint: '#EAF9EF', iconColor: '#16A34A' },
  { id: 'readiness', label: 'Preparedness', icon: 'shield-checkmark-outline', tint: '#EAF5EA', iconColor: '#2E7D32' },
];

type HomeAlert = {
  id: string;
  displayId: string;
  title: string;
  description: string;
  meta: string;
  accent: string;
  icon: string;
  iconColor: string;
};

export default function HomeTabScreen() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [alertState, setAlertState] = useState<{ owner?: string; scope?: string | null; attempt: number; alerts: HomeAlert[]; error: boolean; stale: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [weather, setWeather] = useState<BalagtasWeather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherAttempt, setWeatherAttempt] = useState(0);
  const weatherLoaded = useRef(false);
  const lastManualWeatherRefresh = useRef(0);

  const currentAlerts = alertState?.owner === user?.id && alertState?.scope === user?.barangayId && alertState?.attempt === attempt ? alertState : null;
  const alerts = currentAlerts?.alerts ?? [];
  const loading = !currentAlerts;
  const error = currentAlerts?.error ?? false;

  useEffect(() => {
    return watchAlerts((items, info) => {
    setAlertState({ owner: user?.id, scope: user?.barangayId, attempt, error: false, stale: info?.stale ?? false, alerts: items.slice(0, 3).map((alert) => ({
      id: alert.id,
      displayId: alert.displayId || alert.id,
      title: alert.title,
      description: alert.description,
      meta: `${alert.source} • ${alert.timestamp}`,
      accent: alert.category === 'Critical' ? '#F9D9D5' : alert.category === 'Weather' ? '#F7E2CE' : '#DDEFD8',
      icon: alert.category === 'Critical' ? 'alert-circle-outline' : alert.category === 'Weather' ? 'rainy-outline' : 'megaphone-outline',
      iconColor: alert.category === 'Critical' ? '#DC2626' : alert.category === 'Weather' ? '#D97706' : '#2E7D32',
    })) });
  }, () => { setAlertState((previous) => {
    const sameScope = previous?.owner === user?.id && previous?.scope === user?.barangayId && previous?.attempt === attempt;
    return { owner: user?.id, scope: user?.barangayId, attempt, alerts: sameScope ? previous.alerts : [], error: true, stale: true };
  }); }, user?.barangayId);
  }, [attempt, user?.id, user?.barangayId]);

  useEffect(() => {
    let active = true;
    let sequence = 0;
    const loadWeather = async (force = false) => {
      const request = ++sequence;
      if (!weatherLoaded.current) setWeatherLoading(true);
      const cached = await readCachedBalagtasWeather();
      if (active && request === sequence && cached) setWeather(cached);
      const next = await refreshBalagtasWeather(force);
      if (active && request === sequence) {
        weatherLoaded.current = Boolean(next);
        setWeather(next);
        setWeatherLoading(false);
      }
    };

    void loadWeather(weatherAttempt > 0);
    const refreshTimer = setInterval(() => { void loadWeather(); }, 15 * 60 * 1000);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void loadWeather();
    });
    return () => { active = false; clearInterval(refreshTimer); appState.remove(); };
  }, [weatherAttempt]);

  const weatherTime = weather
    ? new Date(weather.fetchedAt).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Manila' })
    : '';
  const forceWeatherRefresh = () => {
    const now = Date.now();
    if (now - lastManualWeatherRefresh.current < 60_000) return;
    lastManualWeatherRefresh.current = now;
    setWeatherAttempt((value) => value + 1);
  };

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
      <BaseCard style={styles.weatherBanner} backgroundColor={colors.primary}>
        <View style={styles.weatherHeader}>
          <View style={styles.weatherIconCircle}>
            <WeatherArtwork icon={weather ? describeWeather(weather.weatherCode).icon : undefined} fog={weather?.weatherCode === 45 || weather?.weatherCode === 48} />
          </View>
          <View style={styles.weatherCopy}>
            <Text style={styles.weatherPlace}>Balagtas, Bulacan</Text>
            <Text style={styles.weatherCondition}>
              {weather ? `${Math.round(weather.temperatureC)}°C · ${t(weather.condition)}` : weatherLoading ? t('Getting current weather…') : t('Weather unavailable')}
            </Text>
            {weather ? (
              <Text style={styles.weatherMeta}>
                {weather.stale ? `${t('Offline · Last updated')} ${weatherTime}` : `${t(weather.cached ? 'Cached · Last updated' : 'Current conditions')} · ${weatherTime}`}
              </Text>
            ) : (
              <Text style={styles.weatherMeta}>{weatherLoading ? t('Updating weather…') : t('Connect to the internet to load current conditions.')}</Text>
            )}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Refresh weather" onPress={forceWeatherRefresh} style={styles.weatherRefresh}>
            <Ionicons name="refresh-outline" size={22} color={colors.text.inverse} />
          </Pressable>
        </View>
        {weather ? (
          <View style={styles.weatherDetails}>
            <Text style={styles.weatherDetail}>{t('Feels')} {Math.round(weather.feelsLikeC)}°</Text>
            <Text style={styles.weatherDetail}>{t('Rain')} {weather.precipitationMm} mm</Text>
            <Text style={styles.weatherDetail}>{t('Humidity')} {Math.round(weather.humidityPercent)}%</Text>
            <Text style={styles.weatherDetail}>{t('Wind')} {Math.round(weather.windSpeedKmh)} km/h</Text>
          </View>
        ) : null}
      </BaseCard>

      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Latest Alerts</Text>
        <Pressable accessibilityRole="button" style={styles.viewAllButton} onPress={() => router.push('/alerts')}>
          <Text style={styles.viewAll}>View All</Text>
        </Pressable>
      </View>

      {loading || alerts.length === 0 ? (
        <View style={styles.feedState}><FeedState loading={loading} error={error} onRetry={() => { setAttempt(value => value + 1); }} /></View>
      ) : <>
      {currentAlerts?.stale ? <Text style={{ ...typography.styles.caption, color: colors.text.secondary, marginTop: 8 }}>Saved alerts may be out of date. Reconnect to refresh.</Text> : null}
      {alerts.map((alert) => (
        <Pressable key={alert.id} accessibilityRole="button" accessibilityLabel={alert.title} onPress={() => router.push({ pathname: '/alert-details', params: { alertId: alert.id } })} style={({ pressed }) => pressed && { opacity: 0.75 }}><BaseCard style={[styles.alertItem, { backgroundColor: alert.accent }]} backgroundColor={alert.accent}>
          <View style={styles.alertItemHeader}>
            <View style={[styles.alertIconCircle, { backgroundColor: `${alert.iconColor}1A` }]}>
              <Ionicons name={alert.icon as any} size={22} color={alert.iconColor} />
            </View>

            <View style={styles.alertTextContainer}>
              <Text style={styles.alertTitle}>{alert.title}</Text>
              <Text style={styles.alertId}>{alert.displayId}</Text>
              <ExpandableAlertMessage style={styles.alertDescription} message={alert.description} />
              <Text style={styles.alertMeta}>{alert.meta}</Text>
            </View>
          </View>
        </BaseCard></Pressable>
      ))}
      </>}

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
  weatherBanner: {
    marginHorizontal: 18,
    paddingVertical: 18,
    paddingHorizontal: 18,
    marginBottom: 16,
  },
  weatherHeader: { flexDirection: 'row', alignItems: 'center' },
  weatherIconCircle: { width: 68, height: 68, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  weatherCopy: { flex: 1, minWidth: 0, marginLeft: 10 },
  weatherPlace: { ...typography.styles.body, fontFamily: fontFamily.semibold, color: colors.text.inverse },
  weatherCondition: { ...typography.styles.title, fontFamily: fontFamily.bold, fontSize: 20, lineHeight: 28, color: colors.text.inverse, marginTop: 2 },
  weatherMeta: { ...typography.styles.caption, fontSize: 12, color: '#DCEBFF', marginTop: 4 },
  weatherRefresh: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  weatherDetails: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 14, paddingTop: 11, borderTopWidth: 1, borderTopColor: '#86AEFF' },
  weatherDetail: { ...typography.styles.caption, fontSize: 11, color: '#F3F7FF' },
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
  alertId: { ...typography.styles.caption, fontSize: 10, color: colors.text.disabled, marginBottom: 4 },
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
