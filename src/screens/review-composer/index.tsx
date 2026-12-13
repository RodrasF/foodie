import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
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

import { RatingPicker } from '@/components/rating-picker';
import { ThemedText } from '@/components/themed-text';
import {
  SYSTEM_ORDER_SOURCE_IDS,
  type CategoryFieldRecord,
  type CategoryNode,
  type EntryType,
  type OrderSourceRecord,
  type PlaceSummary,
  type PlaceType,
  type ReviewListItem,
  type ReviewPhotoInput,
} from '@/db';
import { useFoodieDb } from '@/db/database-provider';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import {
  formatPlaceTypeLabel,
  formatShortDate,
  normalizeWebsiteUrl,
} from '@/utils/format';
import { captureCurrentLocation } from '@/utils/location';
import {
  deleteLocalPhoto,
  pickAndSavePhotos,
  resolvePhotoUri,
} from '@/utils/photo-storage';

const PLACE_TYPE_OPTIONS: PlaceType[] = [
  'restaurant',
  'bar',
  'cafe',
  'online_store',
  'bakery',
  'store',
];

const FIELD_RATING_STEPS = [1, 2, 3, 4, 5];

export interface ReviewComposerProps {
  reviewId?: string;
  initialEntryType?: EntryType;
  initialPlaceId?: string;
  initialParentReviewId?: string;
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [entryType, setEntryType] = useState<EntryType>(initialEntryType);
  const [categoriesTree, setCategoriesTree] = useState<CategoryNode[]>([]);
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [dynamicFields, setDynamicFields] = useState<CategoryFieldRecord[]>([]);
  const [fieldAnswers, setFieldAnswers] = useState<Record<string, string>>({});

  const [title, setTitle] = useState('');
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

  // Inline create-place state
  const [showNewPlaceForm, setShowNewPlaceForm] = useState(false);
  const [newPlaceName, setNewPlaceName] = useState('');
  const [newPlaceType, setNewPlaceType] = useState<PlaceType>('restaurant');
  const [newPlaceAddress, setNewPlaceAddress] = useState('');
  const [newPlaceCity, setNewPlaceCity] = useState('');
  const [newPlaceWebsite, setNewPlaceWebsite] = useState('');
  const [newPlaceLat, setNewPlaceLat] = useState<number | null>(null);
  const [newPlaceLng, setNewPlaceLng] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  // Inline create-order-source state
  const [showNewSourceInput, setShowNewSourceInput] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');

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

          const initialAnswers: Record<string, string> = {};
          for (const fv of existing.fieldValues) {
            initialAnswers[fv.fieldId] =
              fv.valueText ??
              (fv.valueNumber !== null ? String(fv.valueNumber) : '');
          }
          setFieldAnswers(initialAnswers);
        } else if (tree.length > 0) {
          setSelectedParentId(tree[0].id);
          setSelectedSubId(null);
        }
      } catch (err) {
        if (mounted) {
          setErrorMessage(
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
  }, [db, reviewId, initialEntryType]);

  // Reload category tree when switching entryType in create mode
  const handleEntryTypeChange = useCallback(
    async (nextType: EntryType) => {
      if (isEditing || nextType === entryType) {
        return;
      }
      setEntryType(nextType);
      setFieldAnswers({});
      if (nextType === 'place') {
        setSelectedParentReviewId(null);
        setSelectedOrderSourceId(SYSTEM_ORDER_SOURCE_IDS.inPerson);
      }
      const tree = await db.categories.listTree(nextType);
      setCategoriesTree(tree);
      setSelectedParentId(tree[0]?.id ?? null);
      setSelectedSubId(null);
    },
    [db, entryType, isEditing],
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

  const activeDynamicFields = effectiveCategoryId ? dynamicFields : [];
  const activeVenueReviews =
    entryType === 'item' && selectedPlaceId ? venueReviewsForPlace : [];

  const activeParentNode =
    categoriesTree.find((c) => c.id === selectedParentId) ?? null;

  const handleSelectPlace = (place: PlaceSummary | null) => {
    if (!place) {
      setSelectedPlaceId(null);
      setSelectedParentReviewId(null);
      return;
    }
    setSelectedPlaceId(place.id);
    if (
      place.placeType === 'online_store' &&
      entryType === 'item' &&
      (!selectedOrderSourceId ||
        selectedOrderSourceId === SYSTEM_ORDER_SOURCE_IDS.inPerson)
    ) {
      setSelectedOrderSourceId(SYSTEM_ORDER_SOURCE_IDS.onlineStore);
    }
    if (entryType === 'place' && !title.trim()) {
      setTitle(place.name);
    }
  };

  const handleCreatePlace = async () => {
    const trimmedName = newPlaceName.trim();
    if (!trimmedName) {
      setErrorMessage('Enter a place or store name first.');
      return;
    }
    setErrorMessage(null);
    try {
      const created = await db.places.create({
        name: trimmedName,
        placeType: newPlaceType,
        address: newPlaceType === 'online_store' ? null : newPlaceAddress,
        city: newPlaceType === 'online_store' ? null : newPlaceCity,
        websiteUrl: newPlaceWebsite
          ? normalizeWebsiteUrl(newPlaceWebsite)
          : null,
        latitude: newPlaceType === 'online_store' ? null : newPlaceLat,
        longitude: newPlaceType === 'online_store' ? null : newPlaceLng,
      });

      const refreshed = await db.places.listSummaries();
      setPlaces(refreshed);
      const summary = refreshed.find((p) => p.id === created.id) ?? null;
      handleSelectPlace(summary);

      setShowNewPlaceForm(false);
      setNewPlaceName('');
      setNewPlaceAddress('');
      setNewPlaceCity('');
      setNewPlaceWebsite('');
      setNewPlaceLat(null);
      setNewPlaceLng(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save place',
      );
    }
  };

  const handleUseGps = async () => {
    setLocating(true);
    setErrorMessage(null);
    try {
      const loc = await captureCurrentLocation();
      setNewPlaceLat(loc.latitude);
      setNewPlaceLng(loc.longitude);
      if (loc.address && !newPlaceAddress.trim()) {
        setNewPlaceAddress(loc.address);
      }
      if (loc.city && !newPlaceCity.trim()) {
        setNewPlaceCity(loc.city);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not fetch GPS location',
      );
    } finally {
      setLocating(false);
    }
  };

  const handleCreateOrderSource = async () => {
    const trimmed = newSourceName.trim();
    if (!trimmed) {
      return;
    }
    try {
      const created = await db.orderSources.create(trimmed);
      const refreshed = await db.orderSources.listAll();
      setOrderSources(refreshed);
      setSelectedOrderSourceId(created.id);
      setNewSourceName('');
      setShowNewSourceInput(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to add order source',
      );
    }
  };

  const handleAddPhotos = async (mode: 'library' | 'camera') => {
    setErrorMessage(null);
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
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to add photo',
      );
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
    if (!title.trim()) {
      setErrorMessage('Please enter a name for this review.');
      return;
    }
    if (!effectiveCategoryId) {
      setErrorMessage('Please select a category.');
      return;
    }

    setSaving(true);
    setErrorMessage(null);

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
          title: title.trim(),
          categoryId: effectiveCategoryId,
          rating,
          placeId: selectedPlaceId,
          parentReviewId:
            entryType === 'item' ? selectedParentReviewId : null,
          orderSourceId:
            entryType === 'item'
              ? selectedOrderSourceId
              : SYSTEM_ORDER_SOURCE_IDS.inPerson,
          notes,
          photos: orderedPhotos,
          fieldValues,
        });
      } else {
        await db.reviews.create({
          entryType,
          title: title.trim(),
          categoryId: effectiveCategoryId,
          rating,
          placeId: selectedPlaceId,
          parentReviewId:
            entryType === 'item' ? selectedParentReviewId : null,
          orderSourceId:
            entryType === 'item'
              ? selectedOrderSourceId
              : SYSTEM_ORDER_SOURCE_IDS.inPerson,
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
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save review',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[
        styles.root,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
      behavior="height"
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
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + spacing.xxl },
          ]}
        >
          {errorMessage ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.destructive,
                },
              ]}
            >
              <ThemedText variant="caption" tone="destructive" selectable>
                {errorMessage}
              </ThemedText>
            </View>
          ) : null}

          {/* Entry type toggle (when creating new review) */}
          {!isEditing ? (
            <View
              style={[
                styles.segmented,
                { backgroundColor: colors.surfaceSubtle },
              ]}
            >
              {(
                [
                  ['item', 'Food / Drink'],
                  ['place', 'Place'],
                ] as const
              ).map(([type, label]) => {
                const active = entryType === type;
                return (
                  <Pressable
                    key={type}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => handleEntryTypeChange(type)}
                    style={[
                      styles.segmentBtn,
                      {
                        backgroundColor: active
                          ? colors.surface
                          : 'transparent',
                      },
                    ]}
                  >
                    <ThemedText
                      variant="caption"
                      tone={active ? 'primary' : 'muted'}
                      style={styles.segmentLabel}
                    >
                      {label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {/* 2-Level Category -> Sub-category Picker */}
          <View style={styles.fieldGroup}>
            <ThemedText variant="subhead" tone="muted">
              Category
            </ThemedText>
            <View style={styles.chipWrap}>
              {categoriesTree.map((cat) => {
                const active = selectedParentId === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    accessibilityRole="button"
                    onPress={() => {
                      setSelectedParentId(cat.id);
                      setSelectedSubId(null);
                    }}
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
                      style={styles.chipText}
                    >
                      {cat.name}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            {activeParentNode && activeParentNode.children.length > 0 ? (
              <View
                style={[
                  styles.subTray,
                  {
                    backgroundColor: colors.surface,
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
                  <ThemedText variant="caption" tone="muted">
                    Sub-category (optional)
                  </ThemedText>
                </View>
                <View style={styles.chipWrap}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setSelectedSubId(null)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor:
                          selectedSubId === null
                            ? colors.chipActiveBackground
                            : colors.chipBackground,
                      },
                    ]}
                  >
                    <ThemedText
                      variant="caption"
                      tone={
                        selectedSubId === null
                          ? 'chipActiveForeground'
                          : 'chipForeground'
                      }
                      style={styles.chipText}
                    >
                      General
                    </ThemedText>
                  </Pressable>
                  {activeParentNode.children.map((sub) => {
                    const active = selectedSubId === sub.id;
                    return (
                      <Pressable
                        key={sub.id}
                        accessibilityRole="button"
                        onPress={() => setSelectedSubId(sub.id)}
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
                          style={styles.chipText}
                        >
                          {sub.name}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>

          {/* Name */}
          <View style={styles.fieldGroup}>
            <ThemedText variant="subhead" tone="muted">
              {entryType === 'place' ? 'Place name' : 'Food or drink name'}
            </ThemedText>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={
                entryType === 'place'
                  ? 'e.g. Osteria Mozza, Red Frog'
                  : 'e.g. Truffle Burrata, Westmalle Tripel'
              }
              placeholderTextColor={colors.inkFaint}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.divider,
                  color: colors.ink,
                },
              ]}
            />
          </View>

          {/* Rating */}
          <RatingPicker value={rating} onChange={setRating} />

          {/* Photos */}
          <View style={styles.fieldGroup}>
            <ThemedText variant="subhead" tone="muted">
              Photos
            </ThemedText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoRow}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => handleAddPhotos('library')}
                style={[
                  styles.addPhotoBox,
                  { borderColor: colors.inkFaint },
                ]}
              >
                <MaterialIcons
                  name="photo-library"
                  size={20}
                  color={colors.inkMuted}
                />
                <ThemedText variant="caption" tone="muted">
                  Library
                </ThemedText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => handleAddPhotos('camera')}
                style={[
                  styles.addPhotoBox,
                  { borderColor: colors.inkFaint },
                ]}
              >
                <MaterialIcons
                  name="photo-camera"
                  size={20}
                  color={colors.inkMuted}
                />
                <ThemedText variant="caption" tone="muted">
                  Camera
                </ThemedText>
              </Pressable>

              {photos.map((photo, index) => (
                <View
                  key={`${photo.relativePath}-${index}`}
                  style={[
                    styles.thumbWrap,
                    { backgroundColor: colors.surfaceSubtle },
                  ]}
                >
                  <Image
                    source={{ uri: resolvePhotoUri(photo.relativePath) }}
                    style={styles.thumbImg}
                    contentFit="cover"
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Remove photo ${index + 1}`}
                    onPress={() => handleRemovePhoto(index)}
                    style={styles.removePhotoBtn}
                  >
                    <MaterialIcons name="close" size={14} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          </View>

          {/* Place (Restaurant, Bar, Cafe, or Online Store) */}
          <View
            style={[
              styles.fieldGroup,
              styles.sectionDivider,
              { borderTopColor: colors.divider },
            ]}
          >
            <View style={styles.sectionHeaderRow}>
              <ThemedText variant="subhead" tone="muted">
                Place
              </ThemedText>
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowNewPlaceForm((prev) => !prev)}
              >
                <ThemedText variant="caption" style={styles.linkAction}>
                  {showNewPlaceForm ? 'Cancel' : '+ New place'}
                </ThemedText>
              </Pressable>
            </View>

            <View style={styles.chipWrap}>
              <Pressable
                accessibilityRole="button"
                onPress={() => handleSelectPlace(null)}
                style={[
                  styles.chip,
                  {
                    backgroundColor:
                      selectedPlaceId === null
                        ? colors.chipActiveBackground
                        : colors.chipBackground,
                  },
                ]}
              >
                <ThemedText
                  variant="caption"
                  tone={
                    selectedPlaceId === null
                      ? 'chipActiveForeground'
                      : 'chipForeground'
                  }
                  style={styles.chipText}
                >
                  None
                </ThemedText>
              </Pressable>
              {places.map((place) => {
                const active = selectedPlaceId === place.id;
                return (
                  <Pressable
                    key={place.id}
                    accessibilityRole="button"
                    onPress={() => handleSelectPlace(place)}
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
                      style={styles.chipText}
                    >
                      {place.name}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            {showNewPlaceForm ? (
              <View
                style={[
                  styles.inlineCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.divider,
                  },
                ]}
              >
                <ThemedText variant="caption" tone="muted" style={styles.chipText}>
                  Create place or online store
                </ThemedText>
                <TextInput
                  value={newPlaceName}
                  onChangeText={setNewPlaceName}
                  placeholder="Name (e.g. Osteria Mozza or Beerwulf)"
                  placeholderTextColor={colors.inkFaint}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.divider,
                      color: colors.ink,
                    },
                  ]}
                />

                <View style={styles.chipWrap}>
                  {PLACE_TYPE_OPTIONS.map((type) => {
                    const active = newPlaceType === type;
                    return (
                      <Pressable
                        key={type}
                        accessibilityRole="button"
                        onPress={() => setNewPlaceType(type)}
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
                        >
                          {formatPlaceTypeLabel(type)}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>

                {newPlaceType === 'online_store' ? (
                  <TextInput
                    value={newPlaceWebsite}
                    onChangeText={setNewPlaceWebsite}
                    placeholder="Website URL (e.g. https://www.beerwulf.com)"
                    placeholderTextColor={colors.inkFaint}
                    autoCapitalize="none"
                    keyboardType="url"
                    style={[
                      styles.input,
                      {
                        backgroundColor: colors.background,
                        borderColor: colors.divider,
                        color: colors.ink,
                      },
                    ]}
                  />
                ) : (
                  <>
                    <TextInput
                      value={newPlaceAddress}
                      onChangeText={setNewPlaceAddress}
                      placeholder="Address (optional)"
                      placeholderTextColor={colors.inkFaint}
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.divider,
                          color: colors.ink,
                        },
                      ]}
                    />
                    <TextInput
                      value={newPlaceCity}
                      onChangeText={setNewPlaceCity}
                      placeholder="City (optional)"
                      placeholderTextColor={colors.inkFaint}
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.divider,
                          color: colors.ink,
                        },
                      ]}
                    />
                    <TextInput
                      value={newPlaceWebsite}
                      onChangeText={setNewPlaceWebsite}
                      placeholder="Website URL (optional)"
                      placeholderTextColor={colors.inkFaint}
                      autoCapitalize="none"
                      keyboardType="url"
                      style={[
                        styles.input,
                        {
                          backgroundColor: colors.background,
                          borderColor: colors.divider,
                          color: colors.ink,
                        },
                      ]}
                    />
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleUseGps}
                      disabled={locating}
                      style={[
                        styles.secondaryBtn,
                        { borderColor: colors.divider },
                      ]}
                    >
                      <MaterialIcons
                        name="my-location"
                        size={16}
                        color={colors.inkMuted}
                      />
                      <ThemedText variant="caption" tone="muted">
                        {locating
                          ? 'Getting current location...'
                          : newPlaceLat !== null
                            ? `GPS tagged (${newPlaceLat.toFixed(4)}, ${newPlaceLng?.toFixed(4)})`
                            : 'Use current GPS location'}
                      </ThemedText>
                    </Pressable>
                  </>
                )}

                <Pressable
                  accessibilityRole="button"
                  onPress={handleCreatePlace}
                  style={[
                    styles.inlinePrimaryBtn,
                    { backgroundColor: colors.accent },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    tone="accentForeground"
                    style={styles.saveBtnText}
                  >
                    Save place
                  </ThemedText>
                </Pressable>
              </View>
            ) : null}

            {/* Optional link to a venue review when logging an item at a saved place */}
            {activeVenueReviews.length > 0 ? (
              <View style={styles.fieldGroup}>
                <ThemedText variant="caption" tone="muted">
                  Link to place review (optional)
                </ThemedText>
                <View style={styles.chipWrap}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setSelectedParentReviewId(null)}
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
                        onPress={() => setSelectedParentReviewId(vr.id)}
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
                        >
                          {`${vr.title} (${formatShortDate(vr.createdAt)})`}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>

          {/* Ordered From (for food/drink items) */}
          {entryType === 'item' ? (
            <View style={styles.fieldGroup}>
              <View style={styles.sectionHeaderRow}>
                <ThemedText variant="subhead" tone="muted">
                  Ordered from (optional)
                </ThemedText>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowNewSourceInput((prev) => !prev)}
                >
                  <ThemedText variant="caption" style={styles.linkAction}>
                    {showNewSourceInput ? 'Cancel' : '+ Custom'}
                  </ThemedText>
                </Pressable>
              </View>
              <View style={styles.chipWrap}>
                {orderSources.map((src) => {
                  const active = selectedOrderSourceId === src.id;
                  return (
                    <Pressable
                      key={src.id}
                      accessibilityRole="button"
                      onPress={() =>
                        setSelectedOrderSourceId(active ? null : src.id)
                      }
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
                        style={styles.chipText}
                      >
                        {src.name}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>

              {showNewSourceInput ? (
                <View style={styles.inlineRow}>
                  <TextInput
                    value={newSourceName}
                    onChangeText={setNewSourceName}
                    placeholder="e.g. Wolt, Deliveroo"
                    placeholderTextColor={colors.inkFaint}
                    style={[
                      styles.input,
                      styles.flexInput,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.divider,
                        color: colors.ink,
                      },
                    ]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleCreateOrderSource}
                    style={[
                      styles.addInlineBtn,
                      { backgroundColor: colors.accent },
                    ]}
                  >
                    <ThemedText
                      variant="caption"
                      tone="accentForeground"
                      style={styles.saveBtnText}
                    >
                      Add
                    </ThemedText>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Dynamic Category-Specific Fields (inherited + sub-category) */}
          {activeDynamicFields.length > 0 ? (
            <View
              style={[
                styles.fieldGroup,
                styles.sectionDivider,
                { borderTopColor: colors.divider },
              ]}
            >
              <View style={styles.sectionHeaderRow}>
                <ThemedText variant="overline" tone="muted">
                  {activeParentNode
                    ? selectedSubId
                      ? `${activeParentNode.name} > ${
                          activeParentNode.children.find(
                            (c) => c.id === selectedSubId,
                          )?.name ?? ''
                        } Fields`
                      : `${activeParentNode.name} Fields`
                    : 'Category Fields'}
                </ThemedText>
                <ThemedText variant="caption" tone="faint">
                  Optional
                </ThemedText>
              </View>

              {activeDynamicFields.map((field) => {
                const value = fieldAnswers[field.id] ?? '';
                const setValue = (next: string) =>
                  setFieldAnswers((prev) => ({ ...prev, [field.id]: next }));

                return (
                  <View key={field.id} style={styles.dynamicFieldRow}>
                    <View style={styles.sectionHeaderRow}>
                      <ThemedText variant="caption" tone="muted">
                        {field.unit
                          ? `${field.label} (${field.unit})`
                          : field.label}
                      </ThemedText>
                      {field.inheritedFromCategoryName ? (
                        <ThemedText variant="caption" tone="faint">
                          {field.inheritedFromCategoryName}
                        </ThemedText>
                      ) : null}
                    </View>

                    {field.fieldType === 'select' ? (
                      <View style={styles.chipWrap}>
                        {field.options.map((opt) => {
                          const active = value === opt;
                          return (
                            <Pressable
                              key={opt}
                              accessibilityRole="button"
                              onPress={() => setValue(active ? '' : opt)}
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
                              >
                                {opt}
                              </ThemedText>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : field.fieldType === 'boolean' ? (
                      <View style={styles.chipWrap}>
                        {['Yes', 'No'].map((opt) => {
                          const active = value === opt;
                          return (
                            <Pressable
                              key={opt}
                              accessibilityRole="button"
                              onPress={() => setValue(active ? '' : opt)}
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
                              >
                                {opt}
                              </ThemedText>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : field.fieldType === 'rating' ? (
                      <View style={styles.chipWrap}>
                        {FIELD_RATING_STEPS.map((step) => {
                          const stepStr = String(step);
                          const active = value === stepStr;
                          return (
                            <Pressable
                              key={step}
                              accessibilityRole="button"
                              onPress={() => setValue(active ? '' : stepStr)}
                              style={[
                                styles.ratingPill,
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
                                tone={active ? 'accentForeground' : 'muted'}
                              >
                                {`${step} / 5`}
                              </ThemedText>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : (
                      <TextInput
                        value={value}
                        onChangeText={setValue}
                        keyboardType={
                          field.fieldType === 'number' ? 'decimal-pad' : 'default'
                        }
                        placeholder={`Enter ${field.label.toLowerCase()}...`}
                        placeholderTextColor={colors.inkFaint}
                        style={[
                          styles.input,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.divider,
                            color: colors.ink,
                          },
                        ]}
                      />
                    )}
                  </View>
                );
              })}
            </View>
          ) : null}

          {/* Notes */}
          <View style={styles.fieldGroup}>
            <ThemedText variant="subhead" tone="muted">
              Notes
            </ThemedText>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              multiline
              textAlignVertical="top"
              placeholder="Tasting notes, who you went with, what to order next time..."
              placeholderTextColor={colors.inkFaint}
              style={[
                styles.input,
                styles.notesInput,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.divider,
                  color: colors.ink,
                },
              ]}
            />
          </View>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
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
    gap: spacing.lg,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
  },
  segmentLabel: {
    fontWeight: '600',
  },
  fieldGroup: {
    gap: spacing.sm,
  },
  sectionDivider: {
    paddingTop: spacing.base,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkAction: {
    fontWeight: '600',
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
  chipText: {
    fontWeight: '500',
  },
  subTray: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
  },
  subTrayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    fontSize: 14,
  },
  notesInput: {
    minHeight: 100,
    paddingTop: 12,
  },
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  addPhotoBox: {
    width: 72,
    height: 72,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  thumbWrap: {
    width: 72,
    height: 72,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineCard: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingVertical: 10,
  },
  inlinePrimaryBtn: {
    paddingVertical: 10,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
  },
  inlineRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  flexInput: {
    flex: 1,
  },
  addInlineBtn: {
    paddingHorizontal: spacing.base,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  dynamicFieldRow: {
    gap: 6,
    marginTop: 4,
  },
  ratingPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
});
