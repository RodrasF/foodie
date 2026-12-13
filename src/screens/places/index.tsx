import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { PlacePickerModal } from '@/components/place-picker-modal';
import { RatingBadge } from '@/components/rating-badge';
import { ThemedText } from '@/components/themed-text';
import type { CreatePlaceInput, PlaceSummary } from '@/db';
import { useFoodieDb } from '@/db/database-provider';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import {
  formatDisplayHost,
  formatPlaceTypeLabel,
  formatShortDate,
} from '@/utils/format';

export function PlacesScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useFoodieDb();

  const [searchQuery, setSearchQuery] = useState('');
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [allPlaces, setAllPlaces] = useState<PlaceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [addPlaceOpen, setAddPlaceOpen] = useState(false);

  const loadPlaces = useCallback(async () => {
    try {
      setErrorMessage(null);
      const [list, fullList] = await Promise.all([
        db.places.listSummaries({ search: searchQuery }),
        searchQuery.trim()
          ? db.places.listSummaries()
          : Promise.resolve<PlaceSummary[] | null>(null),
      ]);
      setPlaces(list);
      setAllPlaces(fullList ?? list);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to load places',
      );
    } finally {
      setLoading(false);
    }
  }, [db, searchQuery]);

  const handleCreatePlace = async (input: CreatePlaceInput) => {
    await db.places.create(input);
    await loadPlaces();
  };

  useFocusEffect(
    useCallback(() => {
      loadPlaces();
    }, [loadPlaces]),
  );

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <ThemedText variant="screenTitle">Places</ThemedText>
          <ThemedText variant="caption" tone="muted" style={styles.counter}>
            {`${places.length} saved`}
          </ThemedText>
        </View>

        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.divider },
          ]}
        >
          <MaterialIcons name="search" size={18} color={colors.inkMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search restaurants, bars, online stores..."
            placeholderTextColor={colors.inkFaint}
            returnKeyType="search"
            style={[styles.searchInput, { color: colors.ink }]}
          />
          {searchQuery.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear place search"
              onPress={() => setSearchQuery('')}
              hitSlop={8}
            >
              <MaterialIcons name="close" size={16} color={colors.inkFaint} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.inkMuted} />
        </View>
      ) : errorMessage ? (
        <View style={styles.listPadding}>
          <EmptyState
            title="Could not load places"
            message={errorMessage}
            actionLabel="Try again"
            onAction={loadPlaces}
          />
        </View>
      ) : places.length === 0 ? (
        <View style={styles.listPadding}>
          <EmptyState
            title={searchQuery.trim() ? 'No matching places' : 'No places saved yet'}
            message={
              searchQuery.trim()
                ? 'Try a different restaurant, bar, or online store name.'
                : 'Search for a restaurant, bar, cafe, or online store to start building your places list.'
            }
            actionLabel={searchQuery.trim() ? undefined : 'Add first place'}
            onAction={
              searchQuery.trim() ? undefined : () => setAddPlaceOpen(true)
            }
          />
        </View>
      ) : (
        <FlatList
          data={places}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isOnline = item.placeType === 'online_store';
            const locationLine = isOnline
              ? item.websiteUrl
                ? formatDisplayHost(item.websiteUrl)
                : 'Online store'
              : [item.address, item.city].filter(Boolean).join(', ');

            return (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/place/${item.id}`)}
                style={({ pressed }) => [
                  styles.placeRow,
                  {
                    borderBottomColor: colors.divider,
                    opacity: pressed ? 0.72 : 1,
                  },
                ]}
              >
                <View style={styles.placeLeft}>
                  <ThemedText variant="headline" numberOfLines={1}>
                    {item.name}
                  </ThemedText>
                  <ThemedText variant="caption" tone="muted">
                    {`${formatPlaceTypeLabel(item.placeType)} · ${item.reviewCount} ${
                      item.reviewCount === 1 ? 'review' : 'reviews'
                    }`}
                  </ThemedText>
                  {locationLine ? (
                    <View style={styles.locationRow}>
                      <MaterialIcons
                        name={isOnline ? 'language' : 'place'}
                        size={13}
                        color={colors.inkFaint}
                      />
                      <ThemedText
                        variant="caption"
                        tone="faint"
                        numberOfLines={1}
                        style={styles.locationText}
                      >
                        {locationLine}
                      </ThemedText>
                    </View>
                  ) : null}
                </View>

                <View style={styles.placeRight}>
                  {item.averageRating !== null ? (
                    <RatingBadge rating={item.averageRating} />
                  ) : null}
                  {item.lastReviewedAt ? (
                    <ThemedText variant="caption" tone="faint">
                      {formatShortDate(item.lastReviewedAt)}
                    </ThemedText>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
        />
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add new place"
        onPress={() => setAddPlaceOpen(true)}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: colors.accent,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <MaterialIcons name="add" size={26} color={colors.accentForeground} />
      </Pressable>

      <PlacePickerModal
        visible={addPlaceOpen}
        mode="create"
        savedPlaces={allPlaces}
        onClose={() => setAddPlaceOpen(false)}
        onSelectSaved={(place) => {
          if (place) {
            router.push(`/place/${place.id}`);
          }
        }}
        onCreatePlace={handleCreatePlace}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.base,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  counter: {
    fontVariant: ['tabular-nums'],
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 44,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listPadding: {
    flex: 1,
    paddingHorizontal: spacing.screen,
  },
  listContent: {
    paddingHorizontal: spacing.screen,
    paddingBottom: 96,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.base,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  placeLeft: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  locationText: {
    flex: 1,
  },
  placeRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  fab: {
    position: 'absolute',
    right: spacing.screen,
    bottom: spacing.lg,
    width: 54,
    height: 54,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
});
