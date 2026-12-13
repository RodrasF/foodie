import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import {
  SYSTEM_ORDER_SOURCE_IDS,
  type CategoryNode,
  type OrderSourceRecord,
  type PlaceRecord,
  type ReviewSortBy,
} from '@/db';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';

export interface JournalFilterState {
  parentCategoryId: string | null;
  subCategoryId: string | null;
  orderSourceId: string | null;
  onlineStorePlaceId: string | null;
  sortBy: ReviewSortBy;
}

export const DEFAULT_FILTER_STATE: JournalFilterState = {
  parentCategoryId: null,
  subCategoryId: null,
  orderSourceId: null,
  onlineStorePlaceId: null,
  sortBy: 'created_desc',
};

const SORT_OPTIONS: { value: ReviewSortBy; label: string }[] = [
  { value: 'created_desc', label: 'Most recent' },
  { value: 'rating_desc', label: 'Highest rated' },
  { value: 'updated_desc', label: 'Recently updated' },
  { value: 'title_asc', label: 'Name (A-Z)' },
];

export function countActiveFilters(filters: JournalFilterState): number {
  let count = 0;
  if (filters.parentCategoryId) count += 1;
  if (filters.orderSourceId) count += 1;
  if (filters.sortBy !== 'created_desc') count += 1;
  return count;
}

export function FilterSortSheet({
  visible,
  onClose,
  filters,
  onChange,
  placeCategories,
  itemCategories,
  orderSources,
  onlineStores,
  resultCount,
}: {
  visible: boolean;
  onClose: () => void;
  filters: JournalFilterState;
  onChange: (next: JournalFilterState) => void;
  placeCategories: CategoryNode[];
  itemCategories: CategoryNode[];
  orderSources: OrderSourceRecord[];
  onlineStores: PlaceRecord[];
  resultCount: number;
}) {
  const { colors } = useAppTheme();

  const allParents = [...placeCategories, ...itemCategories];
  const selectedParent =
    allParents.find((cat) => cat.id === filters.parentCategoryId) ?? null;

  const selectParentCategory = (categoryId: string | null) => {
    onChange({
      ...filters,
      parentCategoryId: categoryId,
      subCategoryId: null,
    });
  };

  const selectOrderSource = (sourceId: string | null) => {
    onChange({
      ...filters,
      orderSourceId: sourceId,
      onlineStorePlaceId: null,
    });
  };

  const renderSubCategoryTray = (node: CategoryNode) => (
    <View
      style={[
        styles.subTray,
        { backgroundColor: colors.background, borderColor: colors.divider },
      ]}
    >
      <View style={styles.subTrayHeader}>
        <MaterialIcons
          name="subdirectory-arrow-right"
          size={15}
          color={colors.inkMuted}
        />
        <ThemedText variant="caption" tone="muted" style={styles.subTrayTitle}>
          {node.name} sub-categories
        </ThemedText>
      </View>
      <View style={styles.chipWrap}>
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange({ ...filters, subCategoryId: null })}
          style={[
            styles.subChip,
            {
              backgroundColor:
                filters.subCategoryId === null
                  ? colors.chipActiveBackground
                  : colors.surface,
              borderColor: colors.divider,
            },
          ]}
        >
          <ThemedText
            variant="caption"
            tone={
              filters.subCategoryId === null
                ? 'chipActiveForeground'
                : 'chipForeground'
            }
            style={styles.chipLabel}
          >
            All {node.name}
          </ThemedText>
        </Pressable>
        {node.children.map((child) => {
          const active = filters.subCategoryId === child.id;
          return (
            <Pressable
              key={child.id}
              accessibilityRole="button"
              onPress={() => onChange({ ...filters, subCategoryId: child.id })}
              style={[
                styles.subChip,
                {
                  backgroundColor: active
                    ? colors.chipActiveBackground
                    : colors.surface,
                  borderColor: colors.divider,
                },
              ]}
            >
              <ThemedText
                variant="caption"
                tone={active ? 'chipActiveForeground' : 'chipForeground'}
                style={styles.chipLabel}
              >
                {child.name}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Close filter sheet"
          style={[styles.scrim, { backgroundColor: colors.scrim }]}
          onPress={onClose}
        />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.divider },
          ]}
        >
          <View
            style={[styles.header, { borderBottomColor: colors.divider }]}
          >
            <View
              style={[styles.handle, { backgroundColor: colors.divider }]}
            />
            <View style={styles.headerRow}>
              <ThemedText variant="title">Filter & Sort</ThemedText>
              <Pressable
                accessibilityRole="button"
                onPress={() => onChange(DEFAULT_FILTER_STATE)}
              >
                <ThemedText variant="subhead" tone="muted">
                  Reset all
                </ThemedText>
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Category Hierarchy */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <ThemedText variant="overline" tone="muted">
                  Category
                </ThemedText>
                <Pressable onPress={() => selectParentCategory(null)}>
                  <ThemedText
                    variant="caption"
                    tone={filters.parentCategoryId === null ? 'primary' : 'faint'}
                  >
                    {filters.parentCategoryId === null
                      ? 'Showing all'
                      : 'All categories'}
                  </ThemedText>
                </Pressable>
              </View>

              {/* Places group */}
              <View style={styles.group}>
                <ThemedText variant="caption" tone="faint">
                  Places
                </ThemedText>
                <View style={styles.chipWrap}>
                  {placeCategories.map((cat) => {
                    const active = filters.parentCategoryId === cat.id;
                    const suffix = cat.children.length > 0 ? ' ▾' : '';
                    return (
                      <Pressable
                        key={cat.id}
                        accessibilityRole="button"
                        onPress={() => selectParentCategory(cat.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active
                              ? colors.chipActiveBackground
                              : colors.chipBackground,
                          },
                        ]}
                      >
                        <ThemedText
                          variant="caption"
                          tone={active ? 'chipActiveForeground' : 'chipForeground'}
                          style={styles.chipLabel}
                        >
                          {`${cat.name}${suffix}`}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
                {selectedParent &&
                selectedParent.entryType === 'place' &&
                selectedParent.children.length > 0
                  ? renderSubCategoryTray(selectedParent)
                  : null}
              </View>

              {/* Food & Drinks group */}
              <View style={styles.group}>
                <ThemedText variant="caption" tone="faint">
                  Food & Drinks
                </ThemedText>
                <View style={styles.chipWrap}>
                  {itemCategories.map((cat) => {
                    const active = filters.parentCategoryId === cat.id;
                    const suffix = cat.children.length > 0 ? ' ▾' : '';
                    return (
                      <Pressable
                        key={cat.id}
                        accessibilityRole="button"
                        onPress={() => selectParentCategory(cat.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active
                              ? colors.chipActiveBackground
                              : colors.chipBackground,
                          },
                        ]}
                      >
                        <ThemedText
                          variant="caption"
                          tone={active ? 'chipActiveForeground' : 'chipForeground'}
                          style={styles.chipLabel}
                        >
                          {`${cat.name}${suffix}`}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
                {selectedParent &&
                selectedParent.entryType === 'item' &&
                selectedParent.children.length > 0
                  ? renderSubCategoryTray(selectedParent)
                  : null}
              </View>
            </View>

            {/* Ordered From (with nested Online Store tray) */}
            <View
              style={[
                styles.section,
                styles.sectionBorder,
                { borderTopColor: colors.divider },
              ]}
            >
              <ThemedText variant="overline" tone="muted">
                Ordered from
              </ThemedText>
              <View style={styles.chipWrap}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => selectOrderSource(null)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor:
                        filters.orderSourceId === null
                          ? colors.chipActiveBackground
                          : colors.chipBackground,
                    },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    tone={
                      filters.orderSourceId === null
                        ? 'chipActiveForeground'
                        : 'chipForeground'
                    }
                    style={styles.chipLabel}
                  >
                    All
                  </ThemedText>
                </Pressable>
                {orderSources.map((src) => {
                  const active = filters.orderSourceId === src.id;
                  const isOnlineStore =
                    src.id === SYSTEM_ORDER_SOURCE_IDS.onlineStore;
                  const suffix =
                    isOnlineStore && onlineStores.length > 0 ? ' ▾' : '';
                  return (
                    <Pressable
                      key={src.id}
                      accessibilityRole="button"
                      onPress={() => selectOrderSource(src.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active
                            ? colors.chipActiveBackground
                            : colors.chipBackground,
                        },
                      ]}
                    >
                      <ThemedText
                        variant="caption"
                        tone={active ? 'chipActiveForeground' : 'chipForeground'}
                        style={styles.chipLabel}
                      >
                        {`${src.name}${suffix}`}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>

              {filters.orderSourceId === SYSTEM_ORDER_SOURCE_IDS.onlineStore &&
              onlineStores.length > 0 ? (
                <View
                  style={[
                    styles.subTray,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.divider,
                    },
                  ]}
                >
                  <View style={styles.subTrayHeader}>
                    <MaterialIcons
                      name="subdirectory-arrow-right"
                      size={15}
                      color={colors.inkMuted}
                    />
                    <ThemedText
                      variant="caption"
                      tone="muted"
                      style={styles.subTrayTitle}
                    >
                      Online stores
                    </ThemedText>
                  </View>
                  <View style={styles.chipWrap}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        onChange({ ...filters, onlineStorePlaceId: null })
                      }
                      style={[
                        styles.subChip,
                        {
                          backgroundColor:
                            filters.onlineStorePlaceId === null
                              ? colors.chipActiveBackground
                              : colors.surface,
                          borderColor: colors.divider,
                        },
                      ]}
                    >
                      <ThemedText
                        variant="caption"
                        tone={
                          filters.onlineStorePlaceId === null
                            ? 'chipActiveForeground'
                            : 'chipForeground'
                        }
                        style={styles.chipLabel}
                      >
                        All Online Stores
                      </ThemedText>
                    </Pressable>
                    {onlineStores.map((store) => {
                      const active = filters.onlineStorePlaceId === store.id;
                      return (
                        <Pressable
                          key={store.id}
                          accessibilityRole="button"
                          onPress={() =>
                            onChange({
                              ...filters,
                              onlineStorePlaceId: store.id,
                            })
                          }
                          style={[
                            styles.subChip,
                            {
                              backgroundColor: active
                                ? colors.chipActiveBackground
                                : colors.surface,
                              borderColor: colors.divider,
                            },
                          ]}
                        >
                          <ThemedText
                            variant="caption"
                            tone={active ? 'chipActiveForeground' : 'chipForeground'}
                            style={styles.chipLabel}
                          >
                            {store.name}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>

            {/* Sort By */}
            <View
              style={[
                styles.section,
                styles.sectionBorder,
                { borderTopColor: colors.divider },
              ]}
            >
              <ThemedText variant="overline" tone="muted">
                Sort by
              </ThemedText>
              <View style={styles.sortGrid}>
                {SORT_OPTIONS.map((opt) => {
                  const active = filters.sortBy === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      accessibilityRole="button"
                      onPress={() =>
                        onChange({ ...filters, sortBy: opt.value })
                      }
                      style={[
                        styles.sortOption,
                        {
                          backgroundColor: active
                            ? colors.chipActiveBackground
                            : colors.background,
                          borderColor: colors.divider,
                        },
                      ]}
                    >
                      <ThemedText
                        variant="subhead"
                        tone={active ? 'chipActiveForeground' : 'primary'}
                        style={styles.chipLabel}
                      >
                        {opt.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          <View
            style={[styles.footer, { borderTopColor: colors.divider }]}
          >
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [
                styles.ctaButton,
                {
                  backgroundColor: colors.accent,
                  opacity: pressed ? 0.82 : 1,
                },
              ]}
            >
              <ThemedText
                variant="headline"
                tone="accentForeground"
              >
                {`Show ${resultCount} ${resultCount === 1 ? 'review' : 'reviews'}`}
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderCurve: 'continuous',
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.base,
    gap: spacing.lg,
  },
  section: {
    gap: spacing.md,
  },
  sectionBorder: {
    paddingTop: spacing.base,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  group: {
    gap: spacing.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.full,
  },
  subTray: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
    marginTop: 4,
  },
  subTrayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  subTrayTitle: {
    fontWeight: '500',
  },
  subChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  chipLabel: {
    fontWeight: '500',
  },
  sortGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  sortOption: {
    width: '48.5%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  footer: {
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.base,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  ctaButton: {
    paddingVertical: 14,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
  },
});
