import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import { formatRating } from '@/utils/format';

const HALF_STAR_STEPS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];

export function RatingPicker({
  value,
  onChange,
  label = 'Rating',
}: {
  value: number;
  onChange: (rating: number) => void;
  label?: string;
}) {
  const { colors } = useAppTheme();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ThemedText variant="subhead" tone="muted">
          {label}
        </ThemedText>
        <ThemedText variant="rating" tone="rating">
          {formatRating(value)} / 5.0
        </ThemedText>
      </View>
      <View style={styles.grid}>
        {HALF_STAR_STEPS.map((step) => {
          const selected = value === step;
          return (
            <Pressable
              key={step}
              accessibilityRole="radio"
              accessibilityLabel={`${label} ${formatRating(step)}`}
              accessibilityState={{ selected }}
              onPress={() => onChange(step)}
              style={({ pressed }) => [
                styles.stepButton,
                {
                  backgroundColor: selected
                    ? colors.chipActiveBackground
                    : colors.surface,
                  borderColor: selected
                    ? colors.chipActiveBackground
                    : colors.divider,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <ThemedText
                variant="caption"
                tone={selected ? 'accentForeground' : 'muted'}
                style={styles.stepText}
              >
                {formatRating(step)}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  stepButton: {
    width: '18.5%',
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
