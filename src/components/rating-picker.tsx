import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRef, useState, type ComponentRef } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import { formatRating } from '@/utils/format';

const STARS = [1, 2, 3, 4, 5] as const;

export function ratingFromPosition(x: number, width: number): number {
  if (width <= 0) {
    return 0.5;
  }
  const ratio = Math.max(0, Math.min(1, x / width));
  const halfSteps = Math.max(1, Math.min(10, Math.ceil(ratio * 10)));
  return halfSteps / 2;
}

export function nextRatingOnStarTap(current: number, star: number): number {
  const half = star - 0.5;
  if (current === half) {
    return star;
  }
  return half;
}

export function RatingPicker({
  value,
  onChange,
  label = 'Rating',
  compact = false,
}: {
  value: number;
  onChange: (rating: number) => void;
  label?: string;
  compact?: boolean;
}) {
  const { colors } = useAppTheme();
  const [rowWidth, setRowWidth] = useState(0);
  const [rowPageX, setRowPageX] = useState(0);
  const containerRef = useRef<ComponentRef<typeof View>>(null);
  const dragStartXRef = useRef<number | null>(null);

  const handleLayout = (event: LayoutChangeEvent) => {
    setRowWidth(event.nativeEvent.layout.width);
    containerRef.current?.measureInWindow((x, _y, width) => {
      setRowPageX(x);
      if (width > 0) {
        setRowWidth(width);
      }
    });
  };

  const handleTouchStart = (event: GestureResponderEvent) => {
    dragStartXRef.current = event.nativeEvent.pageX;
    containerRef.current?.measureInWindow((x, _y, width) => {
      setRowPageX(x);
      if (width > 0) {
        setRowWidth(width);
      }
    });
  };

  const handleMoveShouldSetResponder = (event: GestureResponderEvent) => {
    if (dragStartXRef.current === null) {
      return false;
    }
    return Math.abs(event.nativeEvent.pageX - dragStartXRef.current) > 8;
  };

  const handleResponderMove = (event: GestureResponderEvent) => {
    if (rowWidth <= 0) {
      return;
    }
    const relativeX = event.nativeEvent.pageX - rowPageX;
    onChange(ratingFromPosition(relativeX, rowWidth));
  };

  if (compact) {
    return (
      <View style={styles.compactRow}>
        <View
          ref={containerRef}
          onLayout={handleLayout}
          onTouchStart={handleTouchStart}
          onMoveShouldSetResponder={handleMoveShouldSetResponder}
          onResponderMove={handleResponderMove}
          style={styles.compactStars}
        >
          {STARS.map((star) => {
            const iconName: 'star' | 'star-half' | 'star-border' =
              value >= star
                ? 'star'
                : value >= star - 0.5
                  ? 'star-half'
                  : 'star-border';
            const filled = value >= star - 0.5;

            return (
              <Pressable
                key={star}
                accessibilityRole="button"
                accessibilityLabel={`${label} ${star} ${star === 1 ? 'star' : 'stars'}`}
                accessibilityHint="Tap once for half star, tap again for full star, or drag across stars"
                onPress={() => onChange(nextRatingOnStarTap(value, star))}
                style={({ pressed }) => [
                  styles.compactStarTouch,
                  { opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <MaterialIcons
                  name={iconName}
                  size={28}
                  color={filled ? colors.rating : colors.inkFaint}
                />
              </Pressable>
            );
          })}
        </View>

        <View
          style={[
            styles.compactBadge,
            { backgroundColor: colors.surfaceSubtle },
          ]}
        >
          <ThemedText variant="rating" tone="rating">
            {formatRating(value)} / 5.0
          </ThemedText>
        </View>
      </View>
    );
  }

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

      <View
        ref={containerRef}
        onLayout={handleLayout}
        onTouchStart={handleTouchStart}
        onMoveShouldSetResponder={handleMoveShouldSetResponder}
        onResponderMove={handleResponderMove}
        style={[
          styles.starRow,
          {
            backgroundColor: colors.surface,
            borderColor: colors.divider,
          },
        ]}
      >
        {STARS.map((star) => {
          const iconName: 'star' | 'star-half' | 'star-border' =
            value >= star
              ? 'star'
              : value >= star - 0.5
                ? 'star-half'
                : 'star-border';
          const filled = value >= star - 0.5;

          return (
            <Pressable
              key={star}
              accessibilityRole="button"
              accessibilityLabel={`${label} ${star} ${star === 1 ? 'star' : 'stars'}`}
              accessibilityHint="Tap once for half star, tap again for full star, or drag across stars"
              onPress={() => onChange(nextRatingOnStarTap(value, star))}
              style={({ pressed }) => [
                styles.starTouch,
                { opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <MaterialIcons
                name={iconName}
                size={32}
                color={filled ? colors.accent : colors.inkFaint}
              />
            </Pressable>
          );
        })}
      </View>

      <ThemedText variant="caption" tone="faint">
        Tap for .5, tap again for full star, or drag across
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  starRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    height: 52,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  starTouch: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  compactStars: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    maxWidth: 210,
    height: 40,
  },
  compactStarTouch: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
});
