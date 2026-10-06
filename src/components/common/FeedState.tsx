import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LocalizedText as Text } from './LocalizedText';
import { ButtonBase } from '@/components/buttons/ButtonBase';
import { colors } from '@/theme';

export function FeedState({ loading, error, onRetry, emptyTitle = 'No active alerts', emptyMessage = 'New advisories will appear here.' }: { loading?: boolean; error?: boolean; onRetry?: () => void; emptyTitle?: string; emptyMessage?: string }) {
  return <View style={styles.card} accessibilityLiveRegion="polite">
    {loading ? <ActivityIndicator color={colors.primary} /> : <Ionicons name={error ? 'cloud-offline-outline' : 'notifications-off-outline'} size={28} color={colors.text.secondary} />}
    <Text style={styles.title}>{loading ? 'Loading alerts…' : error ? 'Unable to load alerts' : emptyTitle}</Text>
    <Text style={styles.message}>{loading ? 'Checking for the latest advisories.' : error ? 'Check your connection and try again.' : emptyMessage}</Text>
    {error && !loading && onRetry ? <ButtonBase title="Try again" variant="outline" onPress={onRetry} /> : null}
  </View>;
}
const styles = StyleSheet.create({ card: { padding: 20, gap: 10, alignItems: 'center', backgroundColor: colors.surface.default, borderRadius: 16, borderWidth: 1, borderColor: colors.border.default }, title: { fontSize: 16, fontWeight: '600', color: colors.text.primary, textAlign: 'center' }, message: { fontSize: 14, lineHeight: 21, color: colors.text.secondary, textAlign: 'center' } });
