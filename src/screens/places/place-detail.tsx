import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { ReviewCard } from '@/components/review-card';
import { ThemedText } from '@/components/themed-text';
import type { PlaceRecord, ReviewListItem } from '@/db';
import { useFoodieDb } from '@/db/database-provider';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import {
  formatPlaceTypeLabel,
  normalizeWebsiteUrl,
} from '@/utils/format';

export function PlaceDetailScreen({ placeId }: { placeId: string }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useFoodieDb();

  const [place, setPlace] = useState<PlaceRecord | null>(null);
  const [reviews, setReviews] = useState<ReviewListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [foundPlace, placeReviews] = await Promise.all([
        db.places.getById(placeId),
        db.reviews.list({ placeId }),
      ]);
      setPlace(foundPlace);
      setReviews(placeReviews);
    } finally {
      setLoading(false);
    }
  }, [db, placeId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const venueReviews = reviews.filter((r) => r.entryType === 'place');
  const itemReviews = reviews.filter((r) => r.entryType === 'item');

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      <View style={[styles.topBar, { borderBottomColor: colors.divider }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <MaterialIcons name="arrow-back" size={20} color={colors.ink} />
          <ThemedText variant="subhead">Back</ThemedText>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.inkMuted} />
        </View>
      ) : !place ? (
        <View style={styles.padded}>
          <EmptyState
            title="Place not found"
            message="This place may have been deleted."
            actionLabel="Go back"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.headerBlock}>
            <View
              style={[
                styles.typeBadge,
                { backgroundColor: colors.surfaceSubtle },
              ]}
            >
              <ThemedText variant="caption" tone="muted">
                {formatPlaceTypeLabel(place.placeType)}
              </ThemedText>
            </View>
            <ThemedText variant="screenTitle" selectable>
              {place.name}
            </ThemedText>

            {place.address || place.city ? (
              <View style={styles.infoRow}>
                <MaterialIcons name="place" size={16} color={colors.inkMuted} />
                <ThemedText variant="subhead" tone="muted" selectable>
                  {[place.address, place.city].filter(Boolean).join(', ')}
                </ThemedText>
              </View>
            ) : null}

            {place.websiteUrl ? (
              <Pressable
                accessibilityRole="link"
                onPress={() =>
                  Linking.openURL(normalizeWebsiteUrl(place.websiteUrl!))
                }
                style={[
                  styles.websiteCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.divider,
                  },
                ]}
              >
                <MaterialIcons
                  name="language"
                  size={18}
                  color={colors.inkMuted}
                />
                <ThemedText
                  variant="subhead"
                  numberOfLines={1}
                  style={styles.websiteText}
                >
                  {place.websiteUrl}
                </ThemedText>
                <MaterialIcons
                  name="open-in-new"
                  size={16}
                  color={colors.inkFaint}
                />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.actionsRow}>
            {place.placeType !== 'online_store' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: '/review/new',
                    params: { entryType: 'place', placeId: place.id },
                  })
                }
                style={[
                  styles.actionButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.divider,
                  },
                ]}
              >
                <ThemedText variant="caption" style={styles.actionText}>
                  + Review venue
                </ThemedText>
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: '/review/new',
                  params: { entryType: 'item', placeId: place.id },
                })
              }
              style={[
                styles.actionButton,
                {
                  backgroundColor: colors.accent,
                  borderColor: colors.accent,
                },
              ]}
            >
              <ThemedText
                variant="caption"
                tone="accentForeground"
                style={styles.actionText}
              >
                + Log food / drink
              </ThemedText>
            </Pressable>
          </View>

          {venueReviews.length > 0 ? (
            <View style={styles.section}>
              <ThemedText variant="overline" tone="faint">
                Venue Reviews ({venueReviews.length})
              </ThemedText>
              {venueReviews.map((rev) => (
                <ReviewCard
                  key={rev.id}
                  review={rev}
                  onPress={() => router.push(`/review/${rev.id}`)}
                />
              ))}
            </View>
          ) : null}

          {itemReviews.length > 0 ? (
            <View style={styles.section}>
              <ThemedText variant="overline" tone="faint">
                Plates & Drinks ({itemReviews.length})
              </ThemedText>
              {itemReviews.map((rev) => (
                <ReviewCard
                  key={rev.id}
                  review={rev}
                  onPress={() => router.push(`/review/${rev.id}`)}
                />
              ))}
            </View>
          ) : null}

          {reviews.length === 0 ? (
            <EmptyState
              title="No reviews for this place yet"
              message="Log a venue visit or an individual food or drink item from here."
            />
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  padded: {
    flex: 1,
    paddingHorizontal: spacing.screen,
  },
  scrollContent: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.lg,
    gap: spacing.lg,
  },
  headerBlock: {
    gap: spacing.sm,
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  websiteCard: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  websiteText: {
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
  },
  actionText: {
    fontWeight: '600',
  },
  section: {
    gap: spacing.xs,
  },
});
