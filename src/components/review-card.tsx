import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';

import { RatingBadge } from '@/components/rating-badge';
import { ThemedText } from '@/components/themed-text';
import type { ReviewListItem } from '@/db';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import { formatCategoryTrail, formatShortDate } from '@/utils/format';
import { resolvePhotoUri } from '@/utils/photo-storage';

export function ReviewCard({
  review,
  onPress,
}: {
  review: ReviewListItem;
  onPress: () => void;
}) {
  const { colors } = useAppTheme();

  const subtitleParts: string[] = [];
  if (review.placeName && review.entryType !== 'place') {
    subtitleParts.push(review.placeName);
  }
  if (review.orderSourceName && review.orderSourceName !== 'In-Person') {
    subtitleParts.push(review.orderSourceName);
  }
  if (review.entryType === 'place' && review.linkedItemCount > 0) {
    subtitleParts.push(
      `${review.linkedItemCount} linked ${review.linkedItemCount === 1 ? 'item' : 'items'}`,
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${review.title}, rated ${review.rating.toFixed(1)}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          borderBottomColor: colors.divider,
          opacity: pressed ? 0.72 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.thumbnail,
          { backgroundColor: colors.surfaceSubtle },
        ]}
      >
        {review.coverPhotoPath ? (
          <Image
            source={{ uri: resolvePhotoUri(review.coverPhotoPath) }}
            style={styles.thumbnailImage}
            contentFit="cover"
          />
        ) : (
          <MaterialIcons
            name={review.entryType === 'place' ? 'storefront' : 'restaurant'}
            size={22}
            color={colors.inkFaint}
          />
        )}
        {review.photoCount > 1 ? (
          <View style={styles.photoCountBadge}>
            <ThemedText variant="caption" style={styles.photoCountText}>
              {review.photoCount}
            </ThemedText>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.topRow}>
          <ThemedText variant="headline" numberOfLines={1} style={styles.title}>
            {review.title}
          </ThemedText>
          <RatingBadge rating={review.rating} />
        </View>

        <View style={styles.metaRow}>
          <View
            style={[
              styles.categoryTag,
              { backgroundColor: colors.surfaceSubtle },
            ]}
          >
            <ThemedText variant="caption" tone="muted">
              {formatCategoryTrail(review.categoryName, review.parentCategoryName)}
            </ThemedText>
          </View>
          {subtitleParts.length > 0 ? (
            <ThemedText
              variant="caption"
              tone="muted"
              numberOfLines={1}
              style={styles.subtitle}
            >
              {subtitleParts.join(' · ')}
            </ThemedText>
          ) : null}
        </View>

        {review.notes ? (
          <ThemedText variant="caption" tone="faint" numberOfLines={1}>
            {review.notes}
          </ThemedText>
        ) : (
          <ThemedText variant="caption" tone="faint">
            {formatShortDate(review.createdAt)}
          </ThemedText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingVertical: spacing.base,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  thumbnail: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
  },
  photoCountBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  photoCountText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  body: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    minWidth: 0,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  categoryTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  subtitle: {
    flexShrink: 1,
  },
});
