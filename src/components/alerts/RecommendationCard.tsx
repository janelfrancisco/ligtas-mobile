import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { BaseCard } from '@/components/cards/BaseCard';
import { LocalizedText as Text } from '@/components/common/LocalizedText';
import { colors, fontFamily, spacing, typography } from '@/theme';

type RecommendationCardProps = {
  recommendations: string[];
};

export function RecommendationCard({ recommendations }: RecommendationCardProps) {
  return (
    <BaseCard style={styles.card} backgroundColor="#EAF3FF">
      <View style={styles.header}>
        <Ionicons name="shield-checkmark-outline" size={22} color={colors.primary} />
        <Text style={styles.title}>Recommended Actions</Text>
      </View>
      {recommendations.map((recommendation) => (
        <View key={recommendation} style={styles.item}>
          <View style={styles.bullet} />
          <Text style={styles.text}>{recommendation}</Text>
        </View>
      ))}
    </BaseCard>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: '#D5E6FF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    ...typography.styles.body,
    fontFamily: fontFamily.bold,
    color: colors.text.primary,
    marginLeft: spacing.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: spacing.xs,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    marginTop: 6,
    marginRight: spacing.sm,
  },
  text: {
    ...typography.styles.caption,
    flex: 1,
    fontFamily: fontFamily.regular,
    color: colors.text.primary,
    lineHeight: 19,
  },
});
