import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AlertCard, type AlertCardData } from '@/components/alerts/AlertCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AlertFilterChip, type AlertFilter } from '@/components/alerts/AlertFilterChip';
import { EmptyState } from '@/components/common/EmptyState';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { SearchBar } from '@/components/search/SearchBar';
import { useAuth } from '@/contexts/AuthContext';
import { watchAlerts } from '@/services/alerts';
import { colors, fontFamily, spacing, typography } from '@/theme';

const filters: AlertFilter[] = ['All', 'Critical', 'Weather', 'Community'];

export function AlertsScreen() {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<AlertFilter>('All');
  const [alertState, setAlertState] = useState<{ scope?: string | null; alerts: AlertCardData[]; error: boolean } | null>(null);
  const current = alertState?.scope === user?.barangayId ? alertState : null;
  const alerts = useMemo(() => current?.alerts ?? [], [current]);
  const isLoading = !current;
  const hasError = current?.error ?? false;

  useEffect(() => {
    const unsubscribe = watchAlerts(
      (nextAlerts) => {
        setAlertState({ scope: user?.barangayId, alerts: nextAlerts, error: false });
      },
      () => {
        setAlertState({ scope: user?.barangayId, alerts: [], error: true });
      },
      user?.barangayId,
    );

    return unsubscribe;
  }, [user?.barangayId]);

  const filteredAlerts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return alerts.filter((alert) => {
      const matchesFilter = selectedFilter === 'All' || alert.category === selectedFilter;
      const matchesSearch = !normalizedQuery
        || `${alert.title} ${alert.description} ${alert.source}`.toLowerCase().includes(normalizedQuery);

      return matchesFilter && matchesSearch;
    });
  }, [alerts, searchQuery, selectedFilter]);

  const handleAlertPress = (alert: AlertCardData) => {
    router.push(`/alert-details?alertId=${alert.id}` as Href);
  };

  return (
    <ScreenContainer
      header={<AppHeader />}
      scrollable
      contentContainerStyle={styles.content}
      backgroundColor={colors.background.default}
    >
      <Text style={styles.title}>Alerts & Warnings</Text>

      <View style={styles.searchContainer}>
        <SearchBar value={searchQuery} onChangeText={setSearchQuery} />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterList}
        style={styles.filterScroller}
      >
        {filters.map((filter) => (
          <AlertFilterChip
            key={filter}
            label={filter}
            selected={filter === selectedFilter}
            onPress={() => setSelectedFilter(filter)}
          />
        ))}
      </ScrollView>

      <View style={styles.alertList}>
        {isLoading ? (
          <EmptyState title="Loading alerts" description="Checking the latest LGU advisories." style={styles.emptyState} />
        ) : hasError ? (
          <EmptyState title="Unable to load alerts" description="Check your connection and account access." style={styles.emptyState} />
        ) : filteredAlerts.length > 0 ? (
          filteredAlerts.map((alert) => <AlertCard key={alert.id} {...alert} onPress={handleAlertPress} />)
        ) : (
          <EmptyState title="No alerts available" description="You're all caught up." style={styles.emptyState} />
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  title: {
    ...typography.styles.title,
    fontFamily: fontFamily.bold,
    color: colors.text.primary,
    marginHorizontal: 18,
    marginBottom: spacing.md,
  },
  searchContainer: {
    marginHorizontal: 18,
    marginBottom: spacing.md,
  },
  filterScroller: {
    flexGrow: 0,
    marginBottom: spacing.md,
  },
  filterList: {
    paddingHorizontal: 18,
  },
  alertList: {
    marginHorizontal: 18,
  },
  emptyState: {
    marginTop: spacing.lg,
  },
});
