import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryPickerSheet } from '@/components/category-picker-sheet';
import { OrderSourceSheet } from '@/components/order-source-sheet';
import { PhotoPickerSheet } from '@/components/photo-picker-sheet';
import { PlacePickerModal } from '@/components/place-picker-modal';
import { RatingPicker } from '@/components/rating-picker';
import { ThemedText } from '@/components/themed-text';
import { Toast } from '@/components/toast';
import {
  SYSTEM_ORDER_SOURCE_IDS,
  type CategoryFieldRecord,
  type CategoryNode,
  type CreatePlaceInput,
  type EntryType,
  type OrderSourceRecord,
  type PlaceSummary,
  type ReviewListItem,
  type ReviewPhotoInput,
} from '@/db';
import { useFoodieDb } from '@/db/database-provider';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import {
  formatDisplayHost,
  formatPlaceTypeLabel,
  formatShortDate,
} from '@/utils/format';
import {
  deleteLocalPhoto,
  pickAndSavePhotos,
  resolvePhotoUri,
} from '@/utils/photo-storage';

const FIELD_RATING_STEPS = [1, 2, 3, 4, 5];

export interface ReviewComposerProps {
  reviewId?: string;
  initialEntryType?: EntryType;
  initialPlaceId?: string;
  initialParentReviewId?: string;
}

function groupDynamicFields(
  fields: CategoryFieldRecord[],
): CategoryFieldRecord[][] {
  const rows: CategoryFieldRecord[][] = [];
  let index = 0;
  while (index < fields.length) {
    const current = fields[index];
    const next = fields[index + 1];
    if (current.fieldType === 'number' && next?.fieldType === 'number') {
      rows.push([current, next]);
      index += 2;
    } else {
      rows.push([current]);
      index += 1;
    }
  }
  return rows;
}

function formatPlaceSubtitle(place: PlaceSummary): string {
  if (place.placeType === 'online_store') {
    return place.websiteUrl
      ? `${formatDisplayHost(place.websiteUrl)} · Online Store`
      : 'Online Store';
  }
  return [
    formatPlaceTypeLabel(place.placeType),
    place.address,
    place.city,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function ReviewComposerScreen({
  reviewId,
  initialEntryType = 'item',
  initialPlaceId,
  initialParentReviewId,
}: ReviewComposerProps) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useFoodieDb();
  const isEditing = Boolean(reviewId);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastTriggerKey, setToastTriggerKey] = useState(0);
  const [invalidField, setInvalidField] = useState<
    'place' | 'title' | 'category' | null
  >(null);

  const showErrorToast = useCallback(
    (message: string, field: 'place' | 'title' | 'category' | null = null) => {
      setInvalidField(field);
      setToastMessage(message);
      setToastTriggerKey((prev) => prev + 1);
    },
    [],
  );

  const clearValidationError = useCallback(
    (field?: 'place' | 'title' | 'category') => {
      setInvalidField((current) =>
        !field || current === field ? null : current,
      );
      setToastMessage(null);
    },
    [],
  );

  const [entryType, setEntryType] = useState<EntryType>(initialEntryType);
  const [categoriesTree, setCategoriesTree] = useState<CategoryNode[]>([]);
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [dynamicFields, setDynamicFields] = useState<CategoryFieldRecord[]>([]);
  const [fieldAnswers, setFieldAnswers] = useState<Record<string, string>>({});

  const [title, setTitle] = useState('');
  const [customVisitTitleOpen, setCustomVisitTitleOpen] = useState(false);
  const [rating, setRating] = useState(4.0);
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<ReviewPhotoInput[]>([]);
  const [removedPhotoPaths, setRemovedPhotoPaths] = useState<string[]>([]);

  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(
    initialPlaceId || null,
  );
  const [venueReviewsForPlace, setVenueReviewsForPlace] = useState<
    ReviewListItem[]
  >([]);
  const [selectedParentReviewId, setSelectedParentReviewId] = useState<
    string | null
  >(initialParentReviewId || null);

  const [orderSources, setOrderSources] = useState<OrderSourceRecord[]>([]);
  const [selectedOrderSourceId, setSelectedOrderSourceId] = useState<
    string | null
  >(SYSTEM_ORDER_SOURCE_IDS.inPerson);

  // Progressive disclosure & sheets state
  const [contextExpanded, setContextExpanded] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [placePickerOpen, setPlacePickerOpen] = useState(false);
  const [orderSourceSheetOpen, setOrderSourceSheetOpen] = useState(false);
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [pickingPhotos, setPickingPhotos] = useState(false);
  const [photoErrorMessage, setPhotoErrorMessage] = useState<string | null>(
    null,
  );

  const isPlaceReview = entryType === 'place';
  const effectiveCategoryId = selectedSubId ?? selectedParentId;

  // Initial load of lookup data + existing review (if editing)
  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const [allPlaces, allSources, existing] = await Promise.all([
          db.places.listSummaries(),
          db.orderSources.listAll(),
          reviewId ? db.reviews.getById(reviewId) : Promise.resolve(null),
        ]);
        if (!mounted) return;

        setPlaces(allPlaces);
        setOrderSources(allSources);

        const targetEntryType = existing?.entryType ?? initialEntryType;
        setEntryType(targetEntryType);

        const tree = await db.categories.listTree(targetEntryType);
        if (!mounted) return;
        setCategoriesTree(tree);

        if (existing) {
          setTitle(existing.title);
          setRating(existing.rating);
          setNotes(existing.notes ?? '');
          setSelectedPlaceId(existing.placeId);
          setSelectedParentReviewId(existing.parentReviewId);
          setSelectedOrderSourceId(existing.orderSourceId);
          setPhotos(
            existing.photos.map((p) => ({
              relativePath: p.relativePath,
              width: p.width,
              height: p.height,
              caption: p.caption,
              sortOrder: p.sortOrder,
            })),
          );

          if (existing.parentCategoryId) {
            setSelectedParentId(existing.parentCategoryId);
            setSelectedSubId(existing.categoryId);
          } else {
            setSelectedParentId(existing.categoryId);
            setSelectedSubId(null);
          }

          if (existing.entryType === 'place' && existing.placeId) {
            const matchedPlace = allPlaces.find(
              (p) => p.id === existing.placeId,
            );
            if (
              matchedPlace &&
              existing.title.trim() &&
              existing.title.trim() !== matchedPlace.name
            ) {
              setCustomVisitTitleOpen(true);
            }
          }

          const initialAnswers: Record<string, string> = {};
          for (const fv of existing.fieldValues) {
            initialAnswers[fv.fieldId] =
              fv.valueText ??
              (fv.valueNumber !== null ? String(fv.valueNumber) : '');
          }
          setFieldAnswers(initialAnswers);
          if (existing.fieldValues.length > 0) {
            setDetailsExpanded(true);
          }
        } else {
          const initialPlace = initialPlaceId
            ? allPlaces.find((p) => p.id === initialPlaceId) ?? null
            : null;

          if (targetEntryType === 'place' && initialPlace) {
            setTitle(initialPlace.name);
            const matchedCat = tree.find(
              (c) => c.id === initialPlace.placeType,
            );
            setSelectedParentId(matchedCat?.id ?? null);
            setSelectedSubId(null);
          } else {
            setSelectedParentId(null);
            setSelectedSubId(null);
          }
        }
      } catch (err) {
        if (mounted) {
          showErrorToast(
            err instanceof Error ? err.message : 'Unable to initialize form',
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    bootstrap();
    return () => {
      mounted = false;
    };
  }, [db, reviewId, initialEntryType, initialPlaceId, showErrorToast]);

  // Reload category tree when switching entryType in create mode
  const handleEntryTypeChange = useCallback(
    async (nextType: EntryType) => {
      if (isEditing || nextType === entryType) {
        return;
      }
      setEntryType(nextType);
      setFieldAnswers({});
      clearValidationError();
      setCustomVisitTitleOpen(false);

      const tree = await db.categories.listTree(nextType);
      setCategoriesTree(tree);

      if (nextType === 'place') {
        setSelectedParentReviewId(null);
        setSelectedOrderSourceId(SYSTEM_ORDER_SOURCE_IDS.inPerson);

        const currentPlace =
          places.find((p) => p.id === selectedPlaceId) ?? null;
        if (currentPlace?.placeType === 'online_store') {
          setSelectedPlaceId(null);
          setTitle('');
          setSelectedParentId(null);
        } else if (currentPlace) {
          setTitle(currentPlace.name);
          const matchedCat = tree.find((c) => c.id === currentPlace.placeType);
          setSelectedParentId(matchedCat?.id ?? null);
        } else {
          setTitle('');
          setSelectedParentId(null);
        }
      } else {
        setSelectedParentId(null);
      }
      setSelectedSubId(null);
    },
    [clearValidationError, db, entryType, isEditing, places, selectedPlaceId],
  );

  // Load effective dynamic fields whenever selected category changes
  useEffect(() => {
    if (!effectiveCategoryId) {
      return;
    }
    let mounted = true;
    db.categories.getEffectiveFields(effectiveCategoryId).then((fields) => {
      if (mounted) {
        setDynamicFields(fields);
      }
    });
    return () => {
      mounted = false;
    };
  }, [db, effectiveCategoryId]);

  // Load venue reviews for linking when an item review picks a place
  useEffect(() => {
    if (entryType !== 'item' || !selectedPlaceId) {
      return;
    }
    let mounted = true;
    db.reviews
      .list({ placeId: selectedPlaceId, entryType: 'place' })
      .then((list) => {
        if (mounted) {
          setVenueReviewsForPlace(list);
        }
      });
    return () => {
      mounted = false;
    };
  }, [db, entryType, selectedPlaceId]);

  const activeDynamicFields = useMemo(
    () => (effectiveCategoryId ? dynamicFields : []),
    [effectiveCategoryId, dynamicFields],
  );
  const dynamicFieldRows = useMemo(
    () => groupDynamicFields(activeDynamicFields),
    [activeDynamicFields],
  );
  const activeVenueReviews =
    entryType === 'item' && selectedPlaceId ? venueReviewsForPlace : [];

  const activeParentNode =
    categoriesTree.find((c) => c.id === selectedParentId) ?? null;
  const activeSubNode =
    activeParentNode && selectedSubId
      ? activeParentNode.children.find((c) => c.id === selectedSubId) ?? null
      : null;

  const categoryTrail = activeParentNode
    ? activeSubNode
      ? `${activeParentNode.name} > ${activeSubNode.name}`
      : activeParentNode.name
    : isPlaceReview
      ? 'Select venue type'
      : 'Select category';

  const detailsHeading = activeSubNode
    ? `${activeSubNode.name} Details`
    : activeParentNode
      ? `${activeParentNode.name} Details`
      : 'Category Details';

  const filledFieldCount = useMemo(
    () =>
      activeDynamicFields.reduce(
        (count, field) =>
          (fieldAnswers[field.id] ?? '').trim().length > 0 ? count + 1 : count,
        0,
      ),
    [activeDynamicFields, fieldAnswers],
  );

  const dynamicPreviewHint = useMemo(() => {
    if (filledFieldCount > 0) {
      return `${filledFieldCount} of ${activeDynamicFields.length} filled`;
    }
    const labels = activeDynamicFields.slice(0, 3).map((f) => f.label);
    return labels.join(', ') + (activeDynamicFields.length > 3 ? '...' : '');
  }, [activeDynamicFields, filledFieldCount]);

  const selectedPlace =
    places.find((p) => p.id === selectedPlaceId) ?? null;

  const pickerPlaces = useMemo(() => {
    if (!isPlaceReview) {
      return places;
    }
    return places.filter(
      (p) => p.placeType !== 'online_store' || p.id === selectedPlaceId,
    );
  }, [isPlaceReview, places, selectedPlaceId]);

  const selectedOrderSource =
    orderSources.find((s) => s.id === selectedOrderSourceId) ?? null;

  const linkedVenueReview =
    activeVenueReviews.find((vr) => vr.id === selectedParentReviewId) ?? null;

  const showPrefilledBanner =
    !isEditing &&
    Boolean(initialPlaceId) &&
    selectedPlace !== null &&
    selectedPlace.id === initialPlaceId;

  const showOrderSourceRow = !isPlaceReview && !selectedParentReviewId;

  const contextSummary = useMemo(() => {
    const parts: string[] = [selectedPlace ? selectedPlace.name : 'No place'];
    if (linkedVenueReview) {
      parts.push(`Visit ${formatShortDate(linkedVenueReview.createdAt)}`);
    } else if (selectedOrderSource) {
      parts.push(selectedOrderSource.name);
    }
    const hasCustomContext =
      Boolean(selectedPlace) ||
      (selectedOrderSourceId !== null &&
        selectedOrderSourceId !== SYSTEM_ORDER_SOURCE_IDS.inPerson);
    return {
      text: parts.join(' · '),
      hasData: hasCustomContext,
    };
  }, [
    linkedVenueReview,
    selectedOrderSource,
    selectedOrderSourceId,
    selectedPlace,
  ]);

  const handleSelectPlace = (place: PlaceSummary | null) => {
    clearValidationError('place');
    if (!place) {
      setSelectedPlaceId(null);
      setSelectedParentReviewId(null);
      if (isPlaceReview) {
        setTitle('');
        setCustomVisitTitleOpen(false);
      }
      return;
    }

    const placeChanged = place.id !== selectedPlaceId;
    setSelectedPlaceId(place.id);
    if (placeChanged) {
      setSelectedParentReviewId(null);
    }

    if (isPlaceReview) {
      if (!customVisitTitleOpen || !title.trim()) {
        setTitle(place.name);
      }
      if (!isEditing) {
        const matchedCat = categoriesTree.find(
          (c) => c.id === place.placeType,
        );
        if (matchedCat) {
          setSelectedParentId(matchedCat.id);
          setSelectedSubId(null);
          clearValidationError('category');
        }
      }
    } else if (
      place.placeType === 'online_store' &&
      (!selectedOrderSourceId ||
        selectedOrderSourceId === SYSTEM_ORDER_SOURCE_IDS.inPerson)
    ) {
      setSelectedOrderSourceId(SYSTEM_ORDER_SOURCE_IDS.onlineStore);
    }
  };

  const handleSelectParentReview = (parentReviewId: string | null) => {
    setSelectedParentReviewId(parentReviewId);
    if (parentReviewId) {
      setSelectedOrderSourceId(SYSTEM_ORDER_SOURCE_IDS.inPerson);
    }
  };

  const handleCreatePlace = async (input: CreatePlaceInput) => {
    const created = await db.places.create(input);
    const refreshed = await db.places.listSummaries();
    setPlaces(refreshed);
    const summary = refreshed.find((p) => p.id === created.id) ?? null;
    handleSelectPlace(summary);
  };

  const handleCreateOrderSource = async (name: string) => {
    try {
      const created = await db.orderSources.create(name);
      const refreshed = await db.orderSources.listAll();
      setOrderSources(refreshed);
      setSelectedOrderSourceId(created.id);
    } catch (err) {
      showErrorToast(
        err instanceof Error ? err.message : 'Unable to add order source',
      );
    }
  };

  const handleOpenPhotoSheet = () => {
    setPhotoErrorMessage(null);
    setPhotoSheetOpen(true);
  };

  const handleAddPhotos = async (mode: 'library' | 'camera') => {
    if (pickingPhotos) {
      return;
    }
    const startedEmpty = photos.length === 0;
    setPickingPhotos(true);
    setPhotoErrorMessage(null);
    setToastMessage(null);
    try {
      const added = await pickAndSavePhotos(mode);
      if (added.length > 0) {
        setPhotos((prev) => [
          ...prev,
          ...added.map((photo, offset) => ({
            relativePath: photo.relativePath,
            width: photo.width,
            height: photo.height,
            sortOrder: prev.length + offset,
          })),
        ]);
        if (startedEmpty) {
          setPhotoSheetOpen(false);
        }
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to add photo';
      setPhotoErrorMessage(message);
      showErrorToast(message);
    } finally {
      setPickingPhotos(false);
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => {
      const target = prev[index];
      if (target) {
        setRemovedPhotoPaths((paths) => [...paths, target.relativePath]);
      }
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const handleSave = async () => {
    if (isPlaceReview && !selectedPlace) {
      showErrorToast(
        'Please select or add a place for this review.',
        'place',
      );
      return;
    }

    const resolvedTitle = isPlaceReview
      ? title.trim() || selectedPlace?.name || ''
      : title.trim();

    if (!resolvedTitle) {
      showErrorToast('Please enter a food or drink name.', 'title');
      return;
    }
    if (!effectiveCategoryId) {
      showErrorToast(
        isPlaceReview
          ? 'Please select a venue type.'
          : 'Please select a category.',
        'category',
      );
      return;
    }

    setSaving(true);
    clearValidationError();

    try {
      const fieldValues = activeDynamicFields
        .map((field) => {
          const raw = (fieldAnswers[field.id] ?? '').trim();
          if (!raw) {
            return null;
          }
          const isNumeric =
            field.fieldType === 'number' || field.fieldType === 'rating';
          const parsedNumber = isNumeric ? Number(raw.replace(',', '.')) : null;
          return {
            fieldId: field.id,
            valueText: raw,
            valueNumber:
              parsedNumber !== null && Number.isFinite(parsedNumber)
                ? parsedNumber
                : null,
          };
        })
        .filter((v): v is NonNullable<typeof v> => v !== null);

      const orderedPhotos = photos.map((p, index) => ({
        ...p,
        sortOrder: index,
      }));

      if (isEditing && reviewId) {
        await db.reviews.update(reviewId, {
          title: resolvedTitle,
          categoryId: effectiveCategoryId,
          rating,
          placeId: selectedPlaceId,
          parentReviewId: isPlaceReview ? null : selectedParentReviewId,
          orderSourceId: isPlaceReview
            ? SYSTEM_ORDER_SOURCE_IDS.inPerson
            : selectedOrderSourceId,
          notes,
          photos: orderedPhotos,
          fieldValues,
        });
      } else {
        await db.reviews.create({
          entryType,
          title: resolvedTitle,
          categoryId: effectiveCategoryId,
          rating,
          placeId: selectedPlaceId,
          parentReviewId: isPlaceReview ? null : selectedParentReviewId,
          orderSourceId: isPlaceReview
            ? SYSTEM_ORDER_SOURCE_IDS.inPerson
            : selectedOrderSourceId,
          notes,
          photos: orderedPhotos,
          fieldValues,
        });
      }

      for (const removedPath of removedPhotoPaths) {
        deleteLocalPhoto(removedPath);
      }

      router.back();
    } catch (err) {
      showErrorToast(
        err instanceof Error ? err.message : 'Could not save review',
      );
    } finally {
      setSaving(false);
    }
  };

  const renderPhotoControl = () => {
    if (photos.length === 0) {
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add photos"
          onPress={handleOpenPhotoSheet}
          style={({ pressed }) => [
            styles.addPhotoBox,
            { borderColor: colors.inkFaint, opacity: pressed ? 0.78 : 1 },
          ]}
        >
          <MaterialIcons
            name="photo-library"
            size={19}
            color={colors.inkMuted}
          />
          <ThemedText variant="caption" tone="muted">
            Photos
          </ThemedText>
        </Pressable>
      );
    }

    const isStacked = photos.length > 1;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          photos.length === 1
            ? 'Manage 1 photo'
            : `Manage ${photos.length} photos`
        }
        onPress={handleOpenPhotoSheet}
        style={({ pressed }) => [
          styles.photoStackButton,
          { opacity: pressed ? 0.82 : 1 },
        ]}
      >
        {photos.length >= 3 ? (
          <View
            style={[
              styles.photoStackCard,
              styles.photoStackBackTwo,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.surface,
              },
            ]}
          >
            <Image
              source={{ uri: resolvePhotoUri(photos[2].relativePath) }}
              style={styles.thumbImg}
              contentFit="cover"
            />
          </View>
        ) : null}

        {photos.length >= 2 ? (
          <View
            style={[
              styles.photoStackCard,
              styles.photoStackBackOne,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.surface,
              },
            ]}
          >
            <Image
              source={{ uri: resolvePhotoUri(photos[1].relativePath) }}
              style={styles.thumbImg}
              contentFit="cover"
            />
          </View>
        ) : null}

        <View
          style={[
            styles.photoStackCard,
            isStacked ? styles.photoStackFront : styles.photoStackSingle,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.surface,
            },
          ]}
        >
          <Image
            source={{ uri: resolvePhotoUri(photos[0].relativePath) }}
            style={styles.thumbImg}
            contentFit="cover"
          />
        </View>

        <View
          style={[
            styles.photoCountBadge,
            {
              backgroundColor: colors.accent,
              borderColor: colors.surface,
            },
          ]}
        >
          <ThemedText
            variant="caption"
            tone="accentForeground"
            style={styles.photoCountBadgeText}
          >
            {String(photos.length)}
          </ThemedText>
        </View>
      </Pressable>
    );
  };

  const renderDynamicField = (field: CategoryFieldRecord) => {
    const value = fieldAnswers[field.id] ?? '';
    const setValue = (next: string) =>
      setFieldAnswers((prev) => ({ ...prev, [field.id]: next }));
    const labelText = field.unit
      ? `${field.label} (${field.unit})`
      : field.label;

    if (field.fieldType === 'select') {
      return (
        <View key={field.id} style={styles.dynamicFieldCol}>
          <ThemedText variant="caption" tone="muted" style={styles.fieldLabel}>
            {labelText}
          </ThemedText>
          <View style={styles.chipWrap}>
            {field.options.map((opt) => {
              const active = value === opt;
              return (
                <Pressable
                  key={opt}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setValue(active ? '' : opt)}
                  style={[
                    styles.detailChip,
                    {
                      backgroundColor: active
                        ? colors.chipActiveBackground
                        : colors.surface,
                      borderColor: active
                        ? colors.chipActiveBackground
                        : colors.divider,
                    },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    tone={active ? 'chipActiveForeground' : 'chipForeground'}
                  >
                    {opt}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>
      );
    }

    if (field.fieldType === 'boolean') {
      return (
        <View key={field.id} style={styles.inlineFieldRow}>
          <ThemedText variant="caption" tone="muted" style={styles.fieldLabel}>
            {labelText}
          </ThemedText>
          <View style={styles.inlineControls}>
            {['Yes', 'No'].map((opt) => {
              const active = value === opt;
              return (
                <Pressable
                  key={opt}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => setValue(active ? '' : opt)}
                  style={[
                    styles.detailChip,
                    {
                      backgroundColor: active
                        ? colors.chipActiveBackground
                        : colors.surface,
                      borderColor: active
                        ? colors.chipActiveBackground
                        : colors.divider,
                    },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    tone={active ? 'chipActiveForeground' : 'chipForeground'}
                  >
                    {opt}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>
      );
    }

    if (field.fieldType === 'rating') {
      const numericValue = Number(value) || 0;
      return (
        <View key={field.id} style={styles.inlineFieldRow}>
          <ThemedText variant="caption" tone="muted" style={styles.fieldLabel}>
            {labelText}
          </ThemedText>
          <View style={styles.ratingDotsRow}>
            {FIELD_RATING_STEPS.map((step) => {
              const stepStr = String(step);
              const filled = numericValue >= step;
              return (
                <Pressable
                  key={step}
                  accessibilityRole="button"
                  accessibilityLabel={`${field.label} ${step} of 5`}
                  accessibilityState={{ selected: value === stepStr }}
                  onPress={() => setValue(value === stepStr ? '' : stepStr)}
                  style={[
                    styles.ratingDot,
                    {
                      backgroundColor: filled
                        ? colors.chipActiveBackground
                        : colors.surface,
                      borderColor: filled
                        ? colors.chipActiveBackground
                        : colors.divider,
                    },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    tone={filled ? 'chipActiveForeground' : 'chipForeground'}
                    style={styles.ratingDotText}
                  >
                    {stepStr}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>
      );
    }

    return (
      <View key={field.id} style={styles.dynamicFieldCol}>
        <ThemedText variant="caption" tone="muted" style={styles.fieldLabel}>
          {labelText}
        </ThemedText>
        <TextInput
          value={value}
          onChangeText={setValue}
          keyboardType={
            field.fieldType === 'number' ? 'decimal-pad' : 'default'
          }
          placeholder={`Enter ${field.label.toLowerCase()}...`}
          placeholderTextColor={colors.inkFaint}
          style={[
            styles.compactInput,
            {
              backgroundColor: colors.surface,
              borderColor: colors.divider,
              color: colors.ink,
            },
          ]}
        />
      </View>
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
          disabled={saving}
        >
          <ThemedText variant="subhead" tone="muted">
            Cancel
          </ThemedText>
        </Pressable>

        <ThemedText variant="headline">
          {isEditing ? 'Edit Review' : 'New Review'}
        </ThemedText>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save review"
          accessibilityState={{ disabled: saving, busy: saving }}
          onPress={handleSave}
          disabled={saving || loading}
          style={[
            styles.saveBtn,
            {
              backgroundColor: colors.accent,
              opacity: saving || loading ? 0.5 : 1,
            },
          ]}
        >
          <ThemedText
            variant="caption"
            tone="accentForeground"
            style={styles.saveBtnText}
          >
            {saving ? 'Saving...' : 'Save'}
          </ThemedText>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.inkMuted} />
        </View>
      ) : (
        <KeyboardAvoidingView style={styles.root} behavior="height">
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: insets.bottom + spacing.xxl },
            ]}
          >
          {/* Option A Entry Type Selector: separated pills with explicit "or" */}
          {!isEditing ? (
            <View style={styles.entryTypeRow}>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: !isPlaceReview }}
                onPress={() => handleEntryTypeChange('item')}
                style={[
                  styles.entryTypePill,
                  {
                    backgroundColor: !isPlaceReview
                      ? colors.accent
                      : colors.surface,
                    borderColor: !isPlaceReview
                      ? colors.accent
                      : colors.divider,
                  },
                ]}
              >
                <MaterialIcons
                  name="restaurant"
                  size={16}
                  color={
                    !isPlaceReview ? colors.accentForeground : colors.inkMuted
                  }
                />
                <ThemedText
                  variant="caption"
                  tone={!isPlaceReview ? 'accentForeground' : 'muted'}
                  style={styles.entryTypeLabel}
                >
                  Food / Drink
                </ThemedText>
              </Pressable>

              <ThemedText variant="caption" tone="faint" style={styles.orText}>
                or
              </ThemedText>

              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: isPlaceReview }}
                onPress={() => handleEntryTypeChange('place')}
                style={[
                  styles.entryTypePill,
                  {
                    backgroundColor: isPlaceReview
                      ? colors.accent
                      : colors.surface,
                    borderColor: isPlaceReview
                      ? colors.accent
                      : colors.divider,
                  },
                ]}
              >
                <MaterialIcons
                  name="storefront"
                  size={16}
                  color={
                    isPlaceReview ? colors.accentForeground : colors.inkMuted
                  }
                />
                <ThemedText
                  variant="caption"
                  tone={isPlaceReview ? 'accentForeground' : 'muted'}
                  style={styles.entryTypeLabel}
                >
                  Place
                </ThemedText>
              </Pressable>
            </View>
          ) : null}

          {/* Pre-filled linked context pill when launched from a Place or Venue Review */}
          {showPrefilledBanner && selectedPlace ? (
            <View
              style={[
                styles.prefilledBanner,
                { backgroundColor: colors.surfaceSubtle },
              ]}
            >
              <MaterialIcons name="link" size={15} color={colors.inkMuted} />
              <ThemedText
                variant="caption"
                tone="muted"
                numberOfLines={1}
                style={styles.prefilledText}
              >
                {`Logging at ${selectedPlace.name}${
                  linkedVenueReview
                    ? ` · ${formatShortDate(linkedVenueReview.createdAt)} visit`
                    : ''
                }`}
              </ThemedText>
            </View>
          ) : null}

          {/* TIER 1 & 2: Core Journal Card */}
          <View
            style={[
              styles.coreCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.divider,
              },
            ]}
          >
            {isPlaceReview ? (
              <View style={styles.placePrimaryGroup}>
                {/* Primary Row: Photos on the left, mandatory Place picker on the right */}
                <View style={styles.primaryRow}>
                  {renderPhotoControl()}

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Where did you go?"
                    onPress={() => setPlacePickerOpen(true)}
                    style={({ pressed }) => [
                      styles.placeSelectorCard,
                      {
                        backgroundColor: selectedPlace
                          ? colors.surfaceSubtle
                          : colors.background,
                        borderColor:
                          invalidField === 'place' && !selectedPlace
                            ? colors.destructive
                            : colors.divider,
                        opacity: pressed ? 0.78 : 1,
                      },
                    ]}
                  >
                    <MaterialIcons
                      name="place"
                      size={19}
                      color={selectedPlace ? colors.ink : colors.inkMuted}
                    />
                    <View style={styles.placeSelectorTextCol}>
                      {selectedPlace ? (
                        <>
                          <ThemedText variant="headline" numberOfLines={1}>
                            {selectedPlace.name}
                          </ThemedText>
                          <ThemedText
                            variant="caption"
                            tone="muted"
                            numberOfLines={1}
                          >
                            {formatPlaceSubtitle(selectedPlace)}
                          </ThemedText>
                        </>
                      ) : (
                        <ThemedText
                          variant="body"
                          tone="faint"
                          numberOfLines={1}
                        >
                          Where did you go?
                        </ThemedText>
                      )}
                    </View>
                    <MaterialIcons
                      name="chevron-right"
                      size={20}
                      color={colors.inkFaint}
                    />
                  </Pressable>
                </View>

                {/* Optional visit title override once a place is chosen */}
                {selectedPlace ? (
                  customVisitTitleOpen ? (
                    <View style={styles.visitTitleBox}>
                      <View style={styles.sectionHeaderRow}>
                        <ThemedText variant="caption" tone="muted">
                          Visit title (optional)
                        </ThemedText>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setTitle(selectedPlace.name);
                            setCustomVisitTitleOpen(false);
                          }}
                        >
                          <ThemedText variant="caption" tone="faint">
                            Reset
                          </ThemedText>
                        </Pressable>
                      </View>
                      <TextInput
                        value={title}
                        onChangeText={(next) => {
                          setTitle(next);
                          if (invalidField === 'title' || toastMessage) {
                            clearValidationError('title');
                          }
                        }}
                        placeholder="e.g. Friday dinner with friends"
                        placeholderTextColor={colors.inkFaint}
                        style={[
                          styles.compactInput,
                          {
                            backgroundColor: colors.background,
                            borderColor: colors.divider,
                            color: colors.ink,
                          },
                        ]}
                      />
                    </View>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setCustomVisitTitleOpen(true)}
                      style={styles.customTitleTrigger}
                    >
                      <MaterialIcons
                        name="edit"
                        size={14}
                        color={colors.inkFaint}
                      />
                      <ThemedText variant="caption" tone="faint">
                        Customize visit title (defaults to place name)
                      </ThemedText>
                    </Pressable>
                  )
                ) : null}
              </View>
            ) : (
              <View style={styles.primaryRow}>
                {renderPhotoControl()}

                {/* Hero Food / Drink Name Input */}
                <View
                  style={[
                    styles.heroTitleWrap,
                    {
                      borderBottomColor:
                        invalidField === 'title' && !title.trim()
                          ? colors.destructive
                          : colors.divider,
                    },
                  ]}
                >
                  <TextInput
                    value={title}
                    onChangeText={(next) => {
                      setTitle(next);
                      if (next.trim() && (invalidField === 'title' || toastMessage)) {
                        clearValidationError('title');
                      }
                    }}
                    placeholder="What did you have?"
                    placeholderTextColor={colors.inkFaint}
                    style={[styles.heroTitleInput, { color: colors.ink }]}
                  />
                </View>
              </View>
            )}

            {/* Compact Inline Half-Star Rating */}
            <RatingPicker value={rating} onChange={setRating} compact />

            {/* Compact Category / Venue Type Row */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isPlaceReview ? 'Select venue type' : 'Select category'
              }
              onPress={() => setCategorySheetOpen(true)}
              style={({ pressed }) => [
                styles.categoryRow,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor:
                    invalidField === 'category' && !effectiveCategoryId
                      ? colors.destructive
                      : 'transparent',
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <View style={styles.categoryRowLeft}>
                <MaterialIcons
                  name="label-outline"
                  size={17}
                  color={colors.inkMuted}
                />
                <View style={styles.requiredLabelRow}>
                  <ThemedText variant="caption" tone="muted">
                    {isPlaceReview ? 'Venue type' : 'Category'}
                  </ThemedText>
                  <ThemedText variant="caption" tone="destructive">
                    *
                  </ThemedText>
                </View>
              </View>
              <View style={styles.categoryRowRight}>
                <ThemedText
                  variant="caption"
                  tone={activeParentNode ? 'primary' : 'faint'}
                  style={activeParentNode ? styles.categoryValue : undefined}
                  numberOfLines={1}
                >
                  {categoryTrail}
                </ThemedText>
                <MaterialIcons
                  name="chevron-right"
                  size={18}
                  color={colors.inkFaint}
                />
              </View>
            </Pressable>

            {/* Notes directly inside Core Card */}
            <TextInput
              value={notes}
              onChangeText={setNotes}
              multiline
              textAlignVertical="top"
              placeholder={
                isPlaceReview
                  ? 'Vibe, service, seating tips, who you went with...'
                  : 'Tasting notes, standout flavors, would you order again?'
              }
              placeholderTextColor={colors.inkFaint}
              style={[
                styles.notesInput,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.divider,
                  color: colors.ink,
                },
              ]}
            />
          </View>

          {/* TIER 3 & 4: Progressive Disclosure Inspector Rows */}
          {!isPlaceReview || activeDynamicFields.length > 0 ? (
            <View style={styles.optionalSection}>
              <ThemedText
                variant="overline"
                tone="faint"
                style={styles.optionalOverline}
              >
                Optional Details
              </ThemedText>

              {/* Collapsible Where & How (Food / Drink reviews only) */}
              {!isPlaceReview ? (
                <View
                  style={[
                    styles.disclosureCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.divider,
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Where and how"
                    accessibilityState={{ expanded: contextExpanded }}
                    onPress={() => setContextExpanded((prev) => !prev)}
                    style={styles.disclosureHeader}
                  >
                    <MaterialIcons
                      name={
                        selectedPlace?.placeType === 'online_store'
                          ? 'language'
                          : 'place'
                      }
                      size={19}
                      color={
                        contextSummary.hasData ? colors.ink : colors.inkMuted
                      }
                    />
                    <View style={styles.disclosureTextCol}>
                      <ThemedText
                        variant="subhead"
                        style={styles.disclosureTitle}
                      >
                        Where & How
                      </ThemedText>
                      <ThemedText
                        variant="caption"
                        tone={contextSummary.hasData ? 'muted' : 'faint'}
                        numberOfLines={1}
                      >
                        {contextSummary.text}
                      </ThemedText>
                    </View>
                    <MaterialIcons
                      name={
                        contextExpanded
                          ? 'keyboard-arrow-up'
                          : 'keyboard-arrow-down'
                      }
                      size={20}
                      color={colors.inkFaint}
                    />
                  </Pressable>

                  {contextExpanded ? (
                    <View
                      style={[
                        styles.disclosureBody,
                        { borderTopColor: colors.divider },
                      ]}
                    >
                      {/* Place picker */}
                      <View style={styles.fieldGroup}>
                        <View style={styles.sectionHeaderRow}>
                          <ThemedText variant="caption" tone="muted">
                            Place
                          </ThemedText>
                          {selectedPlace ? (
                            <Pressable
                              accessibilityRole="button"
                              onPress={() => handleSelectPlace(null)}
                            >
                              <ThemedText variant="caption" tone="faint">
                                Clear
                              </ThemedText>
                            </Pressable>
                          ) : null}
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Search or select place"
                          onPress={() => setPlacePickerOpen(true)}
                          style={({ pressed }) => [
                            styles.nestedSelectorRow,
                            {
                              backgroundColor: colors.background,
                              borderColor: colors.divider,
                              opacity: pressed ? 0.78 : 1,
                            },
                          ]}
                        >
                          <ThemedText
                            variant="subhead"
                            tone={selectedPlace ? 'primary' : 'faint'}
                            numberOfLines={1}
                            style={styles.flexText}
                          >
                            {selectedPlace
                              ? selectedPlace.name
                              : 'Search or add a place...'}
                          </ThemedText>
                          <MaterialIcons
                            name="chevron-right"
                            size={18}
                            color={colors.inkFaint}
                          />
                        </Pressable>
                      </View>

                      {/* Link to venue review when the selected place has venue reviews */}
                      {activeVenueReviews.length > 0 ? (
                        <View style={styles.fieldGroup}>
                          <ThemedText variant="caption" tone="muted">
                            Link to venue visit
                          </ThemedText>
                          <View style={styles.chipWrap}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityState={{
                                selected: selectedParentReviewId === null,
                              }}
                              onPress={() => handleSelectParentReview(null)}
                              style={[
                                styles.chip,
                                {
                                  backgroundColor:
                                    selectedParentReviewId === null
                                      ? colors.chipActiveBackground
                                      : colors.chipBackground,
                                },
                              ]}
                            >
                              <ThemedText
                                variant="caption"
                                tone={
                                  selectedParentReviewId === null
                                    ? 'chipActiveForeground'
                                    : 'chipForeground'
                                }
                              >
                                Standalone
                              </ThemedText>
                            </Pressable>
                            {activeVenueReviews.map((vr) => {
                              const active = selectedParentReviewId === vr.id;
                              return (
                                <Pressable
                                  key={vr.id}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected: active }}
                                  onPress={() => handleSelectParentReview(vr.id)}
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
                                    tone={
                                      active
                                        ? 'chipActiveForeground'
                                        : 'chipForeground'
                                    }
                                  >
                                    {`${formatShortDate(vr.createdAt)} visit`}
                                  </ThemedText>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      ) : null}

                      {/* Ordered via selector (hidden when linked to a dine-in venue visit) */}
                      {showOrderSourceRow ? (
                        <View style={styles.inlineFieldRow}>
                          <ThemedText variant="caption" tone="muted">
                            Ordered via
                          </ThemedText>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Select ordered via"
                            onPress={() => setOrderSourceSheetOpen(true)}
                            style={[
                              styles.orderSourcePill,
                              { backgroundColor: colors.chipBackground },
                            ]}
                          >
                            <ThemedText
                              variant="caption"
                              tone="chipForeground"
                              style={styles.fieldLabel}
                            >
                              {selectedOrderSource?.name ?? 'Select'}
                            </ThemedText>
                            <MaterialIcons
                              name="chevron-right"
                              size={16}
                              color={colors.inkMuted}
                            />
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* Collapsible Dynamic Category Details */}
              {activeDynamicFields.length > 0 ? (
                <View
                  style={[
                    styles.disclosureCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.divider,
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={detailsHeading}
                    accessibilityState={{ expanded: detailsExpanded }}
                    onPress={() => setDetailsExpanded((prev) => !prev)}
                    style={styles.disclosureHeader}
                  >
                    <MaterialIcons
                      name="tune"
                      size={19}
                      color={
                        filledFieldCount > 0 ? colors.ink : colors.inkMuted
                      }
                    />
                    <View style={styles.disclosureTextCol}>
                      <View style={styles.disclosureTitleRow}>
                        <ThemedText
                          variant="subhead"
                          style={styles.disclosureTitle}
                        >
                          {detailsHeading}
                        </ThemedText>
                        {filledFieldCount > 0 ? (
                          <View
                            style={[
                              styles.countBadge,
                              { backgroundColor: colors.surfaceSubtle },
                            ]}
                          >
                            <ThemedText
                              variant="caption"
                              style={styles.countBadgeText}
                            >
                              {`${filledFieldCount}/${activeDynamicFields.length}`}
                            </ThemedText>
                          </View>
                        ) : null}
                      </View>
                      <ThemedText variant="caption" tone="faint" numberOfLines={1}>
                        {dynamicPreviewHint}
                      </ThemedText>
                    </View>
                    <MaterialIcons
                      name={
                        detailsExpanded
                          ? 'keyboard-arrow-up'
                          : 'keyboard-arrow-down'
                      }
                      size={20}
                      color={colors.inkFaint}
                    />
                  </Pressable>

                  {detailsExpanded ? (
                    <View
                      style={[
                        styles.disclosureBody,
                        {
                          borderTopColor: colors.divider,
                          backgroundColor: colors.surfaceSubtle,
                        },
                      ]}
                    >
                      {dynamicFieldRows.map((pair, rowIndex) =>
                        pair.length === 2 ? (
                          <View
                            key={`row-${rowIndex}`}
                            style={styles.twoColRow}
                          >
                            <View style={styles.twoColItem}>
                              {renderDynamicField(pair[0])}
                            </View>
                            <View style={styles.twoColItem}>
                              {renderDynamicField(pair[1])}
                            </View>
                          </View>
                        ) : (
                          renderDynamicField(pair[0])
                        ),
                      )}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
        </KeyboardAvoidingView>
      )}

      <Toast
        message={toastMessage}
        triggerKey={toastTriggerKey}
        bottomInset={insets.bottom}
        onDismiss={() => setToastMessage(null)}
      />

      <CategoryPickerSheet
        visible={categorySheetOpen}
        title={isPlaceReview ? 'Venue Type' : 'Select Category'}
        categoriesTree={categoriesTree}
        selectedParentId={selectedParentId}
        selectedSubId={selectedSubId}
        onSelect={(parentId, subId) => {
          setSelectedParentId(parentId);
          setSelectedSubId(subId);
          clearValidationError('category');
        }}
        onClose={() => setCategorySheetOpen(false)}
      />

      <PhotoPickerSheet
        visible={photoSheetOpen}
        photos={photos}
        busy={pickingPhotos}
        errorMessage={photoErrorMessage}
        onAddPhotos={handleAddPhotos}
        onRemovePhoto={handleRemovePhoto}
        onClose={() => setPhotoSheetOpen(false)}
      />

      <PlacePickerModal
        visible={placePickerOpen}
        mode="select"
        savedPlaces={pickerPlaces}
        selectedPlaceId={selectedPlaceId}
        onClose={() => setPlacePickerOpen(false)}
        onSelectSaved={handleSelectPlace}
        onCreatePlace={handleCreatePlace}
      />

      <OrderSourceSheet
        visible={orderSourceSheetOpen}
        orderSources={orderSources}
        selectedOrderSourceId={selectedOrderSourceId}
        onSelect={setSelectedOrderSourceId}
        onCreateOrderSource={handleCreateOrderSource}
        onClose={() => setOrderSourceSheetOpen(false)}
      />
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
  saveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
  },
  saveBtnText: {
    fontWeight: '600',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.base,
    gap: spacing.base,
  },
  entryTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  entryTypePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  entryTypeLabel: {
    fontWeight: '600',
  },
  orText: {
    fontWeight: '500',
  },
  prefilledBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  prefilledText: {
    flex: 1,
  },
  coreCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.base,
    gap: spacing.md + 2,
  },
  primaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  placePrimaryGroup: {
    gap: spacing.sm,
  },
  requiredLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  placeSelectorCard: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    minHeight: 62,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  placeSelectorTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  visitTitleBox: {
    gap: 6,
    paddingTop: 2,
  },
  customTitleTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingTop: 2,
  },
  addPhotoBox: {
    width: 62,
    height: 62,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    flexShrink: 0,
  },
  photoStackButton: {
    width: 62,
    height: 62,
    position: 'relative',
    flexShrink: 0,
  },
  photoStackCard: {
    position: 'absolute',
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  photoStackSingle: {
    top: 0,
    left: 0,
    width: 62,
    height: 62,
    zIndex: 3,
  },
  photoStackFront: {
    left: 0,
    bottom: 0,
    width: 56,
    height: 56,
    zIndex: 3,
  },
  photoStackBackOne: {
    right: 0,
    top: 2,
    width: 54,
    height: 54,
    transform: [{ rotate: '6deg' }],
    opacity: 0.92,
    zIndex: 2,
  },
  photoStackBackTwo: {
    left: 4,
    top: 0,
    width: 52,
    height: 52,
    transform: [{ rotate: '-6deg' }],
    opacity: 0.78,
    zIndex: 1,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  photoCountBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: radius.full,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  photoCountBadgeText: {
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '700',
  },
  heroTitleWrap: {
    flex: 1,
    minWidth: 0,
    borderBottomWidth: 1,
    paddingBottom: 2,
  },
  heroTitleInput: {
    fontSize: 17,
    fontWeight: '600',
    paddingVertical: 0,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  categoryRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  categoryRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  categoryValue: {
    fontWeight: '600',
  },
  notesInput: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    minHeight: 74,
    fontSize: 14,
  },
  optionalSection: {
    gap: spacing.sm + 2,
  },
  optionalOverline: {
    paddingHorizontal: 4,
  },
  disclosureCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  disclosureHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.base,
    paddingVertical: 13,
  },
  disclosureTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  disclosureTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  disclosureTitle: {
    fontWeight: '600',
  },
  countBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  countBadgeText: {
    fontWeight: '600',
  },
  disclosureBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldGroup: {
    gap: 6,
  },
  nestedSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  flexText: {
    flex: 1,
  },
  orderSourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  twoColItem: {
    flex: 1,
  },
  dynamicFieldCol: {
    gap: 6,
  },
  fieldLabel: {
    fontWeight: '500',
  },
  inlineFieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  inlineControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  ratingDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ratingDot: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingDotText: {
    fontWeight: '600',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  detailChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  compactInput: {
    borderWidth: 1,
    borderRadius: radius.sm + 2,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    fontSize: 13,
  },
});
