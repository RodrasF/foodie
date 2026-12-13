import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { type ComponentRef, useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { RatingBadge } from '@/components/rating-badge';
import { ThemedText } from '@/components/themed-text';
import type { ReviewDetail } from '@/db';
import { useFoodieDb } from '@/db/database-provider';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import {
  formatCategoryTrail,
  formatShortDate,
  normalizeWebsiteUrl,
} from '@/utils/format';
import { computeDetailPhotoHeight } from '@/utils/photo-layout';
import { deleteLocalPhoto, resolvePhotoUri } from '@/utils/photo-storage';

export function ReviewDetailScreen({ reviewId }: { reviewId: string }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const router = useRouter();
  const db = useFoodieDb();
  const photoWidth = Math.max(240, windowWidth - spacing.screen * 2);

  const [review, setReview] = useState<ReviewDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const viewerInitialIndexRef = useRef(0);
  const viewerScrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);

  const openPhotoViewer = (index: number) => {
    viewerInitialIndexRef.current = index;
    setViewerIndex(index);
  };

  const photoHeight = computeDetailPhotoHeight(
    photoWidth,
    review?.photos ?? [],
  );

  const handleViewerScrollEnd = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    if (!review || review.photos.length === 0 || windowWidth <= 0) {
      return;
    }
    const nextIndex = Math.round(
      event.nativeEvent.contentOffset.x / windowWidth,
    );
    const clamped = Math.max(0, Math.min(review.photos.length - 1, nextIndex));
    setViewerIndex(clamped);
  };

  const loadReview = useCallback(async () => {
    try {
      const found = await db.reviews.getById(reviewId);
      setReview(found);
    } finally {
      setLoading(false);
    }
  }, [db, reviewId]);

  useFocusEffect(
    useCallback(() => {
      loadReview();
    }, [loadReview]),
  );

  const handleDelete = () => {
    if (!review) {
      return;
    }
    Alert.alert(
      'Delete review',
      `Delete "${review.title}"? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const photoPaths = review.photos.map((p) => p.relativePath);
            await db.reviews.delete(review.id);
            for (const path of photoPaths) {
              deleteLocalPhoto(path);
            }
            router.back();
          },
        },
      ],
    );
  };

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
    >
      {/* Top Bar */}
      <View style={[styles.topBar, { borderBottomColor: colors.divider }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <MaterialIcons name="arrow-back" size={20} color={colors.ink} />
          <ThemedText variant="subhead">Back</ThemedText>
        </Pressable>

        {review ? (
          <View style={styles.topActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit review"
              onPress={() => router.push(`/review/edit/${review.id}`)}
              style={styles.topActionBtn}
            >
              <MaterialIcons name="edit" size={18} color={colors.inkMuted} />
              <ThemedText variant="subhead" tone="muted">
                Edit
              </ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete review"
              onPress={handleDelete}
              style={styles.topActionBtn}
            >
              <MaterialIcons
                name="delete-outline"
                size={19}
                color={colors.destructive}
              />
            </Pressable>
          </View>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.inkMuted} />
        </View>
      ) : !review ? (
        <View style={styles.padded}>
          <EmptyState
            title="Review not found"
            message="This review may have been removed."
            actionLabel="Go back"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + spacing.xxl },
          ]}
        >
          {/* Photo gallery */}
          {review.photos.length === 1 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="View full photo"
              onPress={() => openPhotoViewer(0)}
              style={[
                styles.photoFrame,
                {
                  width: photoWidth,
                  height: photoHeight,
                  backgroundColor: colors.surfaceSubtle,
                },
              ]}
            >
              <Image
                source={{ uri: resolvePhotoUri(review.photos[0].relativePath) }}
                style={styles.photoImage}
                contentFit="cover"
              />
            </Pressable>
          ) : review.photos.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={photoWidth + spacing.md}
              snapToAlignment="start"
              contentContainerStyle={styles.photoStrip}
            >
              {review.photos.map((photo, index) => (
                <Pressable
                  key={photo.id}
                  accessibilityRole="button"
                  accessibilityLabel={`View photo ${index + 1} of ${review.photos.length}`}
                  onPress={() => openPhotoViewer(index)}
                  style={[
                    styles.photoFrame,
                    {
                      width: photoWidth,
                      height: photoHeight,
                      backgroundColor: colors.surfaceSubtle,
                    },
                  ]}
                >
                  <Image
                    source={{ uri: resolvePhotoUri(photo.relativePath) }}
                    style={styles.photoImage}
                    contentFit="cover"
                  />
                  <View style={styles.photoIndexPill}>
                    <ThemedText variant="caption" style={styles.photoIndexText}>
                      {`${index + 1} / ${review.photos.length}`}
                    </ThemedText>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          {/* Title, badges & rating */}
          <View style={styles.titleBlock}>
            <View style={styles.titleHeader}>
              <View style={styles.titleCol}>
                <View style={styles.badgesRow}>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    <ThemedText variant="caption" tone="muted">
                      {formatCategoryTrail(
                        review.categoryName,
                        review.parentCategoryName,
                      )}
                    </ThemedText>
                  </View>
                  {review.orderSourceName &&
                  review.orderSourceName !== 'In-Person' ? (
                    <View
                      style={[
                        styles.badge,
                        styles.badgeWithIcon,
                        { backgroundColor: colors.surfaceSubtle },
                      ]}
                    >
                      <MaterialIcons
                        name="shopping-bag"
                        size={12}
                        color={colors.inkMuted}
                      />
                      <ThemedText variant="caption" tone="muted">
                        {review.orderSourceName}
                      </ThemedText>
                    </View>
                  ) : null}
                </View>
                <ThemedText variant="title" selectable style={styles.reviewTitle}>
                  {review.title}
                </ThemedText>
              </View>
              <RatingBadge rating={review.rating} size="md" />
            </View>

            {review.entryType === 'place' &&
            (review.placeAddress || review.placeCity) ? (
              <View style={styles.addressRow}>
                <MaterialIcons name="place" size={15} color={colors.inkMuted} />
                <ThemedText variant="caption" tone="muted" selectable>
                  {[review.placeAddress, review.placeCity]
                    .filter(Boolean)
                    .join(', ')}
                </ThemedText>
              </View>
            ) : null}
          </View>

          {/* Linked parent restaurant/bar review OR place / online store card */}
          {review.parentReview ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/review/${review.parentReview!.id}`)}
              style={[
                styles.linkCard,
                { backgroundColor: colors.surface, borderColor: colors.divider },
              ]}
            >
              <MaterialIcons name="link" size={18} color={colors.inkMuted} />
              <View style={styles.linkCardBody}>
                <ThemedText variant="caption" tone="faint">
                  {`Linked ${review.parentReview.categoryName.toLowerCase()} review`}
                </ThemedText>
                <ThemedText variant="headline" numberOfLines={1}>
                  {review.parentReview.title}
                </ThemedText>
              </View>
              <RatingBadge rating={review.parentReview.rating} />
              <MaterialIcons
                name="chevron-right"
                size={20}
                color={colors.inkFaint}
              />
            </Pressable>
          ) : review.placeId && review.placeName ? (
            <View style={styles.placeCardsStack}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/place/${review.placeId!}`)}
                style={[
                  styles.linkCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.divider,
                  },
                ]}
              >
                <MaterialIcons
                  name={
                    review.placeType === 'online_store' ? 'language' : 'place'
                  }
                  size={18}
                  color={colors.inkMuted}
                />
                <View style={styles.linkCardBody}>
                  <ThemedText variant="caption" tone="faint">
                    {review.placeType === 'online_store'
                      ? 'Online store'
                      : 'Place'}
                  </ThemedText>
                  <ThemedText variant="headline" numberOfLines={1}>
                    {review.placeName}
                  </ThemedText>
                  {review.placeWebsiteUrl ? (
                    <ThemedText
                      variant="caption"
                      tone="muted"
                      numberOfLines={1}
                    >
                      {review.placeWebsiteUrl}
                    </ThemedText>
                  ) : null}
                </View>
                <MaterialIcons
                  name="chevron-right"
                  size={20}
                  color={colors.inkFaint}
                />
              </Pressable>

              {review.placeWebsiteUrl ? (
                <Pressable
                  accessibilityRole="link"
                  onPress={() =>
                    Linking.openURL(
                      normalizeWebsiteUrl(review.placeWebsiteUrl!),
                    )
                  }
                  style={[
                    styles.openUrlBtn,
                    {
                      backgroundColor: colors.surfaceSubtle,
                    },
                  ]}
                >
                  <MaterialIcons
                    name="open-in-new"
                    size={15}
                    color={colors.ink}
                  />
                  <ThemedText variant="caption" style={styles.openUrlText}>
                    Open store website
                  </ThemedText>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* Category-specific fields grid */}
          {review.fieldValues.length > 0 ? (
            <View style={styles.section}>
              <ThemedText variant="overline" tone="faint">
                {`${review.categoryName} Details`}
              </ThemedText>
              <View
                style={[
                  styles.attrGrid,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.divider,
                  },
                ]}
              >
                {review.fieldValues.map((fv) => {
                  let display = fv.valueText ?? '';
                  if (fv.fieldType === 'rating' && fv.valueNumber !== null) {
                    display = `${fv.valueNumber} / 5`;
                  } else if (
                    fv.fieldType === 'number' &&
                    fv.valueNumber !== null
                  ) {
                    display = fv.unit
                      ? `${fv.valueNumber} ${fv.unit}`
                      : String(fv.valueNumber);
                  } else if (fv.unit && display) {
                    display = `${display} ${fv.unit}`;
                  }

                  return (
                    <View
                      key={fv.id}
                      style={[
                        styles.attrCell,
                        { borderColor: colors.divider },
                      ]}
                    >
                      <ThemedText variant="caption" tone="faint">
                        {fv.label}
                      </ThemedText>
                      <ThemedText variant="subhead" style={styles.attrValue}>
                        {display}
                      </ThemedText>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Notes */}
          {review.notes ? (
            <View style={styles.section}>
              <ThemedText variant="overline" tone="faint">
                Notes
              </ThemedText>
              <ThemedText variant="body" selectable>
                {review.notes}
              </ThemedText>
            </View>
          ) : null}

          {/* Linked plates & drinks for place reviews */}
          {review.entryType === 'place' ? (
            <View
              style={[
                styles.section,
                styles.sectionBorder,
                { borderTopColor: colors.divider },
              ]}
            >
              <View style={styles.linkedHeader}>
                <ThemedText variant="overline" tone="muted">
                  {`Plates & Drinks Here (${review.linkedItems.length})`}
                </ThemedText>
                <Pressable
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/review/new',
                      params: {
                        entryType: 'item',
                        placeId: review.placeId ?? '',
                        parentReviewId: review.id,
                      },
                    })
                  }
                  style={[
                    styles.addPlateBtn,
                    { backgroundColor: colors.surfaceSubtle },
                  ]}
                >
                  <ThemedText variant="caption" style={styles.addPlateText}>
                    + Add item
                  </ThemedText>
                </Pressable>
              </View>

              {review.linkedItems.length > 0 ? (
                <View
                  style={[
                    styles.linkedList,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.divider,
                    },
                  ]}
                >
                  {review.linkedItems.map((item, idx) => (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      onPress={() => router.push(`/review/${item.id}`)}
                      style={[
                        styles.linkedRow,
                        idx > 0
                          ? {
                              borderTopWidth: StyleSheet.hairlineWidth,
                              borderTopColor: colors.divider,
                            }
                          : undefined,
                      ]}
                    >
                      <View style={styles.linkedRowBody}>
                        <ThemedText variant="headline" numberOfLines={1}>
                          {item.title}
                        </ThemedText>
                        <ThemedText variant="caption" tone="muted">
                          {formatCategoryTrail(
                            item.categoryName,
                            item.parentCategoryName,
                          )}
                        </ThemedText>
                      </View>
                      <RatingBadge rating={item.rating} />
                      <MaterialIcons
                        name="chevron-right"
                        size={18}
                        color={colors.inkFaint}
                      />
                    </Pressable>
                  ))}
                </View>
              ) : (
                <View
                  style={[
                    styles.emptyLinked,
                    { borderColor: colors.divider },
                  ]}
                >
                  <ThemedText variant="caption" tone="faint">
                    No individual plates or drinks logged for this visit yet.
                  </ThemedText>
                </View>
              )}
            </View>
          ) : null}

          {/* Created & Updated Timestamps */}
          <View
            style={[styles.timestamps, { borderTopColor: colors.divider }]}
          >
            <ThemedText variant="caption" tone="faint">
              {`Created ${formatShortDate(review.createdAt)}`}
            </ThemedText>
            <ThemedText variant="caption" tone="faint">
              {`Updated ${formatShortDate(review.updatedAt)}`}
            </ThemedText>
          </View>
        </ScrollView>
      )}

      {/* Fullscreen uncropped photo viewer */}
      <Modal
        visible={viewerIndex !== null && Boolean(review?.photos.length)}
        transparent={false}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setViewerIndex(null)}
      >
        <View style={styles.viewerRoot}>
          <View
            style={[
              styles.viewerHeader,
              { paddingTop: insets.top + spacing.sm },
            ]}
          >
            {review && review.photos.length > 1 && viewerIndex !== null ? (
              <ThemedText variant="subhead" style={styles.viewerCounter}>
                {`${viewerIndex + 1} / ${review.photos.length}`}
              </ThemedText>
            ) : (
              <View />
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close photo viewer"
              onPress={() => setViewerIndex(null)}
              style={styles.viewerCloseBtn}
            >
              <MaterialIcons name="close" size={22} color="#FFFFFF" />
            </Pressable>
          </View>

          {review && viewerIndex !== null ? (
            <ScrollView
              ref={viewerScrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onLayout={() => {
                const startIdx = viewerInitialIndexRef.current;
                if (startIdx > 0) {
                  viewerScrollRef.current?.scrollTo({
                    x: startIdx * windowWidth,
                    y: 0,
                    animated: false,
                  });
                }
              }}
              onMomentumScrollEnd={handleViewerScrollEnd}
            >
              {review.photos.map((photo) => (
                <View
                  key={photo.id}
                  style={{ width: windowWidth, height: windowHeight }}
                >
                  <Image
                    source={{ uri: resolvePhotoUri(photo.relativePath) }}
                    style={styles.viewerImage}
                    contentFit="contain"
                  />
                </View>
              ))}
            </ScrollView>
          ) : null}
        </View>
      </Modal>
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
    justifyContent: 'space-between',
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
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.base,
  },
  topActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
    paddingTop: spacing.lg,
    gap: spacing.lg,
  },
  photoStrip: {
    gap: spacing.md,
  },
  photoFrame: {
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoIndexPill: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.52)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  photoIndexText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '500',
  },
  titleBlock: {
    gap: spacing.sm,
  },
  titleHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titleCol: {
    flex: 1,
    gap: 6,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  badgeWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reviewTitle: {
    marginTop: 2,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  placeCardsStack: {
    gap: spacing.sm,
  },
  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  linkCardBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  openUrlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  openUrlText: {
    fontWeight: '600',
  },
  section: {
    gap: spacing.sm,
  },
  sectionBorder: {
    paddingTop: spacing.base,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  attrGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  attrCell: {
    width: '50%',
    padding: spacing.md,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  attrValue: {
    fontWeight: '600',
  },
  linkedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addPlateBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  addPlateText: {
    fontWeight: '600',
  },
  linkedList: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  linkedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  linkedRowBody: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  emptyLinked: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.base,
    alignItems: 'center',
  },
  timestamps: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.base,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  viewerRoot: {
    flex: 1,
    backgroundColor: '#000000',
  },
  viewerHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.sm,
  },
  viewerCounter: {
    color: '#FFFFFF',
    fontWeight: '600',
    backgroundColor: 'rgba(0, 0, 0, 0.52)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  viewerCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: {
    width: '100%',
    height: '100%',
  },
});
