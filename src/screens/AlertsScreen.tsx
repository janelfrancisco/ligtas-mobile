import { AlertDateFilter } from '@/components/alerts/AlertDateFilter';
import { matchesAlertDate, type AlertDateRange } from '@/services/alertFeed';
import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AlertCard, type AlertCardData } from '@/components/alerts/AlertCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { AlertFilterChip, type AlertFilter } from '@/components/alerts/AlertFilterChip';
import { EmptyState } from '@/components/common/EmptyState';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { SearchBar } from '@/components/search/SearchBar';
import { useResidentAlerts } from '@/contexts/ResidentAlertsContext';
import { colors, spacing, typography } from '@/theme';

const filters: AlertFilter[] = ['All', 'Critical', 'Weather', 'Community'];

export function AlertsScreen() {
  const { alerts, loading: isLoading, error: hasError, stale, retry } = useResidentAlerts();
  const [dateRange, setDateRange] = useState<AlertDateRange>({start:null,end:null,error:''});
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<AlertFilter>('All');

  const filteredAlerts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return alerts.filter((alert) => {
      const matchesFilter = selectedFilter === 'All' || alert.category === selectedFilter;
      const matchesSearch = !normalizedQuery
        || `${alert.title} ${alert.description} ${alert.source}`.toLowerCase().includes(normalizedQuery);

      return matchesFilter && matchesSearch && matchesAlertDate(alert.publishedAt, dateRange);
    });
  }, [alerts, searchQuery, selectedFilter, dateRange]);

  const handleAlertPress = (alert: AlertCardData) => {
    router.push(`/alert-details?alertId=${alert.id}` as Href);
  };

  return (
    <ScreenContainer bottomSafeArea={false}
      header={<AppHeader />}
      scrollable
      contentContainerStyle={styles.content}
      backgroundColor={colors.background.default}
    >
      <View style={styles.headingRow}>
        <Text style={styles.title}>Alerts & Warnings</Text>
        <AlertDateFilter compact onChange={setDateRange} />
      </View>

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
        ) : filteredAlerts.length > 0 ? (
          <>
            {stale ? <Text style={styles.staleNotice}>Saved alerts may be out of date. Reconnect to refresh.</Text> : null}
            {filteredAlerts.map((alert) => <AlertCard key={alert.id} {...alert} onPress={handleAlertPress} />)}
          </>
        ) : hasError ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Retry loading alerts" onPress={retry}>
            <EmptyState title="Unable to load alerts" description="Tap to retry." style={styles.emptyState} />
          </Pressable>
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
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginHorizontal: 18,
    marginBottom: spacing.md,
  },
  title: {
    ...typography.styles.screenTitle,
    color: colors.text.primary,
    flex: 1,
    minWidth: 0,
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
  staleNotice: {
    ...typography.styles.caption,
    color: colors.text.secondary,
    marginTop: 4,
    marginBottom: spacing.sm,
  },
  emptyState: {
    marginTop: spacing.lg,
  },
});
