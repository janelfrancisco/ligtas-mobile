import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { AlertCard, type AlertCardData } from '@/components/alerts/AlertCard';
import { AlertFilterChip, type AlertFilter } from '@/components/alerts/AlertFilterChip';
import { EmptyState } from '@/components/common/EmptyState';
import { AppHeader } from '@/components/layout/AppHeader';
import { ScreenContainer } from '@/components/layout/ScreenContainer';
import { SearchBar } from '@/components/search/SearchBar';
import { colors, fontFamily, spacing, typography } from '@/theme';

const filters: AlertFilter[] = ['All', 'Critical', 'Weather', 'Community'];

// Replace this local source with Firebase data when the alerts service is connected.
const mockAlerts: AlertCardData[] = [
  {
    id: 'heavy-rainfall-warning',
    category: 'Weather',
    title: 'Heavy Rainfall Warning',
    description: 'Heavy to intense rainfall is expected within the next 3 hours. Possible flooding in low-lying areas.',
    source: 'PAGASA',
    timestamp: 'Today • 3:45 PM',
  },
  {
    id: 'thunderstorm-advisory',
    category: 'Weather',
    title: 'Thunderstorm Advisory',
    description: 'Moderate to heavy rainfall with lightning, strong winds, and possible flooding may occur.',
    source: 'PAGASA',
    timestamp: 'Today • 2:30 PM',
  },
  {
    id: 'flood-advisory',
    category: 'Weather',
    title: 'Flood Advisory',
    description: 'Residents near rivers and low-lying areas are advised to monitor water levels and prepare to evacuate.',
    source: 'MDRRMO',
    timestamp: 'Today • 1:15 PM',
  },
  {
    id: 'evacuation-notice',
    category: 'Critical',
    title: 'Evacuation Notice - Barangay San Roque',
    description: 'Mandatory evacuation for residents near the riverbanks. Proceed to San Roque National High School.',
    source: 'MDRRMO',
    timestamp: 'Today • 12:45 PM',
  },
  {
    id: 'community-announcement',
    category: 'Community',
    title: 'Community Announcement',
    description: 'The barangay hall will distribute emergency supply packs beginning at 9:00 AM tomorrow.',
    source: 'LGU',
    timestamp: 'Yesterday • 5:20 PM',
  },
  {
    id: 'road-closure-advisory',
    category: 'Critical',
    title: 'Road Closure Advisory',
    description: 'The Mabini Bridge access road is temporarily closed because of rising floodwater.',
    source: 'LGU',
    timestamp: 'Yesterday • 4:10 PM',
  },
];

export function AlertsScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<AlertFilter>('All');
  const isLoading = false;

  const filteredAlerts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return mockAlerts.filter((alert) => {
      const matchesFilter = selectedFilter === 'All' || alert.category === selectedFilter;
      const matchesSearch = !normalizedQuery
        || `${alert.title} ${alert.description} ${alert.source}`.toLowerCase().includes(normalizedQuery);

      return matchesFilter && matchesSearch;
    });
  }, [searchQuery, selectedFilter]);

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
        {isLoading ? null : filteredAlerts.length > 0 ? (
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
