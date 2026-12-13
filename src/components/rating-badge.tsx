import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import { formatRating } from '@/utils/format';

export function RatingBadge({
  rating,
  size = 'sm',
}: {
  rating: number;
  size?: 'sm' | 'md';
}) {
  const { colors } = useAppTheme();

  if (size === 'md') {
    return (
      <View
        style={[
          styles.pill,
          { backgroundColor: colors.surfaceSubtle },
        ]}
      >
        <MaterialIcons name="star" size={16} color={colors.rating} />
        <ThemedText variant="headline" tone="rating" style={styles.tabular}>
          {formatRating(rating)}
        </ThemedText>
      </View>
    );
  }

  return (
    <View style={styles.inline}>
      <MaterialIcons name="star" size={14} color={colors.rating} />
      <ThemedText variant="rating" tone="rating">
        {formatRating(rating)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
