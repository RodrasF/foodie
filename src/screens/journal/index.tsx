import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import {
  countActiveFilters,
  DEFAULT_FILTER_STATE,
  FilterSortSheet,
  type JournalFilterState,
} from '@/components/filter-sort-sheet';
import { ReviewCard } from '@/components/review-card';
import { ThemedText } from '@/components/themed-text';
import {
  SYSTEM_ORDER_SOURCE_IDS,
  type CategoryNode,
  type OrderSourceRecord,
  type PlaceRecord,
  type ReviewListItem,
} from '@/db';
import { useFoodieDb } from '@/db/database-provider';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import { formatSortLabel } from '@/utils/format';

export function JournalScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useFoodieDb();

  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] =
    useState<JournalFilterState>(DEFAULT_FILTER_STATE);
  const [sheetVisible, setSheetVisible] = useState(false);

  const [reviews, setReviews] = useState<ReviewListItem[]>([]);
  const [placeCategories, setPlaceCategories] = useState<CategoryNode[]>([]);
  const [itemCategories, setItemCategories] = useState<CategoryNode[]>([]);
  const [orderSources, setOrderSources] = useState<OrderSourceRecord[]>([]);
  const [onlineStores, setOnlineStores] = useState<PlaceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const effectiveCategoryId =
    filters.subCategoryId ?? filters.parentCategoryId ?? undefined;

  const loadData = useCallback(async () => {
    try {
      setErrorMessage(null);
      const [list, placesTree, itemsTree, sources, stores] = await Promise.all([
        db.reviews.list({
          search: searchQuery,
          categoryId: effectiveCategoryId,
          orderSourceId: filters.orderSourceId ?? undefined,
          onlineStorePlaceId: filters.onlineStorePlaceId ?? undefined,
          sortBy: filters.sortBy,
        }),
        db.categories.listTree('place'),
        db.categories.listTree('item'),
        db.orderSources.listAll(),
        db.places.listOnlineStoresWithReviews(),
      ]);
      setReviews(list);
      setPlaceCategories(placesTree);
      setItemCategories(itemsTree);
      setOrderSources(sources);
      setOnlineStores(stores);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to load reviews',
      );
    } finally {
      setLoading(false);
    }
  }, [
    db,
    searchQuery,
    effectiveCategoryId,
    filters.orderSourceId,
    filters.onlineStorePlaceId,
    filters.sortBy,
  ]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const activeFilterCount = countActiveFilters(filters);

  const activePills = useMemo(() => {
    const pills: { key: string; label: string; onClear: () => void }[] = [];
    const allParents = [...placeCategories, ...itemCategories];

    if (filters.parentCategoryId) {
      const parent = allParents.find((c) => c.id === filters.parentCategoryId);
      const child = parent?.children.find(
        (c) => c.id === filters.subCategoryId,
      );
      if (parent) {
        pills.push({
          key: 'category',
          label: child ? `${parent.name} > ${child.name}` : parent.name,
          onClear: () =>
            setFilters((prev) => ({
              ...prev,
              parentCategoryId: null,
              subCategoryId: null,
            })),
        });
      }
    }

    if (filters.orderSourceId) {
      const source = orderSources.find((s) => s.id === filters.orderSourceId);
      const store =
        filters.orderSourceId === SYSTEM_ORDER_SOURCE_IDS.onlineStore &&
        filters.onlineStorePlaceId
          ? onlineStores.find((s) => s.id === filters.onlineStorePlaceId)
          : null;
      if (source) {
        pills.push({
          key: 'source',
          label: store ? `${source.name} > ${store.name}` : source.name,
          onClear: () =>
            setFilters((prev) => ({
              ...prev,
              orderSourceId: null,
              onlineStorePlaceId: null,
            })),
        });
      }
    }

    if (filters.sortBy !== 'created_desc') {
      pills.push({
        key: 'sort',
        label: `Sort: ${formatSortLabel(filters.sortBy)}`,
        onClear: () =>
          setFilters((prev) => ({ ...prev, sortBy: 'created_desc' })),
      });
    }

    return pills;
  }, [filters, placeCategories, itemCategories, orderSources, onlineStores]);

  const hasSearchOrFilters =
    searchQuery.trim().length > 0 || activeFilterCount > 0;

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <ThemedText variant="screenTitle">Journal</ThemedText>
          <ThemedText variant="caption" tone="muted" style={styles.counter}>
            {`${reviews.length} ${reviews.length === 1 ? 'entry' : 'entries'}`}
          </ThemedText>
        </View>

        {/* Search bar + Filter & Sort trigger */}
        <View style={styles.searchRow}>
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
              placeholder="Food, category, or place..."
              placeholderTextColor={colors.inkFaint}
              returnKeyType="search"
              style={[styles.searchInput, { color: colors.ink }]}
            />
            {searchQuery.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setSearchQuery('')}
                hitSlop={8}
              >
                <MaterialIcons name="close" size={16} color={colors.inkFaint} />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filter and sort reviews"
            onPress={() => setSheetVisible(true)}
            style={({ pressed }) => [
              styles.filterButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.divider,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            <MaterialIcons name="tune" size={18} color={colors.ink} />
            <ThemedText variant="caption" style={styles.filterButtonLabel}>
              Filter
            </ThemedText>
            {activeFilterCount > 0 ? (
              <View
                style={[
                  styles.filterBadge,
                  { backgroundColor: colors.accent },
                ]}
              >
                <ThemedText
                  variant="caption"
                  tone="accentForeground"
                  style={styles.filterBadgeText}
                >
                  {activeFilterCount}
                </ThemedText>
              </View>
            ) : null}
          </Pressable>
        </View>

        {/* Active filter pills (only visible when filters or non-default sort are set) */}
        {activePills.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillsRow}
          >
            {activePills.map((pill) => {
              const isPrimaryPill = pill.key === 'category';
              return (
                <Pressable
                  key={pill.key}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove filter ${pill.label}`}
                  onPress={pill.onClear}
                  style={[
                    styles.activePill,
                    {
                      backgroundColor: isPrimaryPill
                        ? colors.chipActiveBackground
                        : colors.chipBackground,
                    },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    tone={
                      isPrimaryPill ? 'chipActiveForeground' : 'chipForeground'
                    }
                    style={styles.activePillText}
                  >
                    {pill.label}
                  </ThemedText>
                  <MaterialIcons
                    name="close"
                    size={13}
                    color={
                      isPrimaryPill
                        ? colors.chipActiveForeground
                        : colors.chipForeground
                    }
                  />
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}
      </View>

      {/* Content states */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.inkMuted} />
        </View>
      ) : errorMessage ? (
        <View style={styles.listPadding}>
          <EmptyState
            title="Could not load reviews"
            message={errorMessage}
            actionLabel="Try again"
            onAction={loadData}
          />
        </View>
      ) : reviews.length === 0 ? (
        <View style={styles.listPadding}>
          <EmptyState
            title={
              hasSearchOrFilters
                ? 'No matching reviews'
                : 'No food experiences yet'
            }
            message={
              hasSearchOrFilters
                ? 'Try clearing a filter or searching another dish, category, or place.'
                : 'Log a restaurant, bar, delivery order, beer, or favorite plate to start your journal.'
            }
            actionLabel={hasSearchOrFilters ? 'Clear filters' : 'Log first review'}
            onAction={() => {
              if (hasSearchOrFilters) {
                setSearchQuery('');
                setFilters(DEFAULT_FILTER_STATE);
              } else {
                router.push('/review/new');
              }
            }}
          />
        </View>
      ) : (
        <FlatList
          data={reviews}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <ReviewCard
              review={item}
              onPress={() => router.push(`/review/${item.id}`)}
            />
          )}
        />
      )}

      {/* Minimal FAB */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Log new review"
        onPress={() => router.push('/review/new')}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: colors.accent,
            opacity: pressed ? 0.84 : 1,
          },
        ]}
      >
        <MaterialIcons name="add" size={26} color={colors.accentForeground} />
      </Pressable>

      <FilterSortSheet
        visible={sheetVisible}
        onClose={() => setSheetVisible(false)}
        filters={filters}
        onChange={setFilters}
        placeCategories={placeCategories}
        itemCategories={itemCategories}
        orderSources={orderSources}
        onlineStores={onlineStores}
        resultCount={reviews.length}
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
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchBox: {
    flex: 1,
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
  filterButton: {
    height: 44,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterButtonLabel: {
    fontWeight: '600',
  },
  filterBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  filterBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  activePillText: {
    fontWeight: '500',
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
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.16)',
  },
});
