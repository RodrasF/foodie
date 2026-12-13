import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import type { CreatePlaceInput, PlaceSummary, PlaceType } from '@/db';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import {
  formatDisplayHost,
  formatPlaceTypeLabel,
  normalizeWebsiteUrl,
} from '@/utils/format';
import {
  captureCurrentLocation,
  getOptionalLocationBias,
  type LocationCoordinates,
} from '@/utils/location';
import {
  searchPlacesOnline,
  type PlaceSearchSuggestion,
} from '@/utils/place-search';

const PLACE_TYPE_OPTIONS: PlaceType[] = [
  'restaurant',
  'bar',
  'cafe',
  'online_store',
  'bakery',
  'store',
];

const SEARCH_DEBOUNCE_MS = 1000;

function iconForPlaceType(
  placeType: PlaceType,
): React.ComponentProps<typeof MaterialIcons>['name'] {
  switch (placeType) {
    case 'bar':
      return 'local-bar';
    case 'cafe':
      return 'local-cafe';
    case 'bakery':
      return 'bakery-dining';
    case 'online_store':
      return 'language';
    case 'store':
      return 'storefront';
    default:
      return 'restaurant';
  }
}

export interface PlacePickerModalProps {
  visible: boolean;
  mode: 'select' | 'create';
  savedPlaces: PlaceSummary[];
  selectedPlaceId?: string | null;
  onClose: () => void;
  onSelectSaved?: (place: PlaceSummary | null) => void;
  onCreatePlace: (input: CreatePlaceInput) => Promise<void>;
}

interface DraftPlace {
  fromMap: boolean;
  name: string;
  placeType: PlaceType;
  address: string;
  city: string;
  websiteUrl: string;
  latitude: number | null;
  longitude: number | null;
}

const EMPTY_DRAFT: DraftPlace = {
  fromMap: false,
  name: '',
  placeType: 'restaurant',
  address: '',
  city: '',
  websiteUrl: '',
  latitude: null,
  longitude: null,
};

export function PlacePickerModal(props: PlacePickerModalProps) {
  return (
    <Modal
      visible={props.visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={props.onClose}
    >
      {props.visible ? <PlacePickerModalContent {...props} /> : null}
    </Modal>
  );
}

function PlacePickerModalContent({
  mode,
  savedPlaces,
  selectedPlaceId = null,
  onClose,
  onSelectSaved,
  onCreatePlace,
}: PlacePickerModalProps) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState<'search' | 'confirm'>('search');
  const [query, setQuery] = useState('');
  const [mapResults, setMapResults] = useState<PlaceSearchSuggestion[]>([]);
  const [searchingMap, setSearchingMap] = useState(false);
  const [mapSearchFailed, setMapSearchFailed] = useState(false);
  const [hasSearchedMap, setHasSearchedMap] = useState(false);

  const [locationBias, setLocationBias] = useState<LocationCoordinates | null>(
    null,
  );
  const [requestingBias, setRequestingBias] = useState(false);

  const [draft, setDraft] = useState<DraftPlace>(EMPTY_DRAFT);
  const [locatingDraft, setLocatingDraft] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  // Silently read last-known GPS bias if permission was already granted
  useEffect(() => {
    let active = true;
    getOptionalLocationBias().then((coords) => {
      if (active && coords) {
        setLocationBias(coords);
      }
    });
    return () => {
      active = false;
      abortRef.current?.abort();
    };
  }, []);

  const trimmedQuery = query.trim();
  const canSearchMap = trimmedQuery.length >= 3;

  const handleQueryChange = (next: string) => {
    setQuery(next);
    const nextTrimmed = next.trim();
    if (nextTrimmed.length < 3) {
      setMapResults([]);
      setSearchingMap(false);
      setMapSearchFailed(false);
      setHasSearchedMap(false);
    } else {
      setSearchingMap(true);
      setMapSearchFailed(false);
    }
  };

  // Debounced OpenStreetMap search
  useEffect(() => {
    if (step !== 'search' || !canSearchMap) {
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const timer = setTimeout(() => {
      searchPlacesOnline(trimmedQuery, {
        bias: locationBias,
        limit: 6,
        signal: controller.signal,
      })
        .then((results) => {
          if (controller.signal.aborted) {
            return;
          }
          setMapResults(results);
          setHasSearchedMap(true);
          setMapSearchFailed(false);
        })
        .catch((err) => {
          if (controller.signal.aborted) {
            return;
          }
          if (err instanceof Error && err.name === 'AbortError') {
            return;
          }
          setMapResults([]);
          setHasSearchedMap(true);
          setMapSearchFailed(true);
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setSearchingMap(false);
          }
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [step, canSearchMap, trimmedQuery, locationBias]);

  const matchingSavedPlaces = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return savedPlaces;
    }
    return savedPlaces.filter((place) => {
      const haystack = [
        place.name,
        place.city ?? '',
        place.address ?? '',
        place.websiteUrl ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [savedPlaces, query]);

  const handleEnableNearbyBias = async () => {
    setRequestingBias(true);
    setErrorMessage(null);
    try {
      const loc = await captureCurrentLocation();
      setLocationBias({ latitude: loc.latitude, longitude: loc.longitude });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to access GPS location',
      );
    } finally {
      setRequestingBias(false);
    }
  };

  const openConfirmFromSuggestion = (suggestion: PlaceSearchSuggestion) => {
    setErrorMessage(null);
    setDraft({
      fromMap: true,
      name: suggestion.name,
      placeType: suggestion.placeType,
      address: suggestion.address ?? '',
      city: suggestion.city ?? '',
      websiteUrl: '',
      latitude: suggestion.latitude,
      longitude: suggestion.longitude,
    });
    setStep('confirm');
  };

  const openConfirmManual = (placeType: PlaceType) => {
    setErrorMessage(null);
    setDraft({
      fromMap: false,
      name: query.trim(),
      placeType,
      address: '',
      city: '',
      websiteUrl: '',
      latitude: null,
      longitude: null,
    });
    setStep('confirm');
  };

  const handleUseGpsInConfirm = async () => {
    setLocatingDraft(true);
    setErrorMessage(null);
    try {
      const loc = await captureCurrentLocation();
      setLocationBias({ latitude: loc.latitude, longitude: loc.longitude });
      setDraft((prev) => ({
        ...prev,
        latitude: loc.latitude,
        longitude: loc.longitude,
        address: prev.address.trim() ? prev.address : (loc.address ?? ''),
        city: prev.city.trim() ? prev.city : (loc.city ?? ''),
      }));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not fetch GPS location',
      );
    } finally {
      setLocatingDraft(false);
    }
  };

  const handleSaveDraft = async () => {
    const trimmedName = draft.name.trim();
    if (!trimmedName) {
      setErrorMessage('Enter a place or online store name first.');
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    try {
      const isOnline = draft.placeType === 'online_store';
      await onCreatePlace({
        name: trimmedName,
        placeType: draft.placeType,
        address: isOnline ? null : draft.address.trim() || null,
        city: isOnline ? null : draft.city.trim() || null,
        websiteUrl: draft.websiteUrl.trim()
          ? normalizeWebsiteUrl(draft.websiteUrl)
          : null,
        latitude: isOnline ? null : draft.latitude,
        longitude: isOnline ? null : draft.longitude,
      });
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save place',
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
        {/* Modal Header */}
        <View style={[styles.topBar, { borderBottomColor: colors.divider }]}>
          {step === 'confirm' ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setErrorMessage(null);
                setStep('search');
              }}
              disabled={saving}
              style={styles.headerAction}
            >
              <MaterialIcons
                name="arrow-back"
                size={18}
                color={colors.inkMuted}
              />
              <ThemedText variant="subhead" tone="muted">
                Back
              </ThemedText>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={styles.headerAction}
            >
              <ThemedText variant="subhead" tone="muted">
                Close
              </ThemedText>
            </Pressable>
          )}

          <ThemedText variant="headline">
            {step === 'confirm'
              ? draft.fromMap
                ? 'Confirm Place'
                : 'New Place'
              : mode === 'select'
                ? 'Select Place'
                : 'Add Place'}
          </ThemedText>

          {step === 'confirm' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save place"
              onPress={handleSaveDraft}
              disabled={saving}
              style={[
                styles.saveBtn,
                {
                  backgroundColor: colors.accent,
                  opacity: saving ? 0.5 : 1,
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
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>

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

        {step === 'search' ? (
          <View style={styles.body}>
            {/* Search Input */}
            <View style={styles.searchSection}>
              <View
                style={[
                  styles.searchBox,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.divider,
                  },
                ]}
              >
                <MaterialIcons
                  name="search"
                  size={18}
                  color={colors.inkMuted}
                />
                <TextInput
                  value={query}
                  onChangeText={handleQueryChange}
                  placeholder="Search a restaurant, bar, cafe, or online store..."
                  placeholderTextColor={colors.inkFaint}
                  autoFocus
                  returnKeyType="search"
                  style={[styles.searchInput, { color: colors.ink }]}
                />
                {searchingMap ? (
                  <ActivityIndicator size="small" color={colors.inkMuted} />
                ) : query.length > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                    onPress={() => handleQueryChange('')}
                    hitSlop={8}
                  >
                    <MaterialIcons
                      name="close"
                      size={16}
                      color={colors.inkFaint}
                    />
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.biasRow}>
                {locationBias ? (
                  <View style={styles.biasBadge}>
                    <MaterialIcons
                      name="my-location"
                      size={13}
                      color={colors.inkMuted}
                    />
                    <ThemedText variant="caption" tone="muted">
                      Prioritizing places near your location
                    </ThemedText>
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleEnableNearbyBias}
                    disabled={requestingBias}
                    style={styles.biasBadge}
                  >
                    <MaterialIcons
                      name="my-location"
                      size={13}
                      color={colors.inkMuted}
                    />
                    <ThemedText variant="caption" tone="muted">
                      {requestingBias
                        ? 'Getting location...'
                        : 'Use my location to rank nearby places first'}
                    </ThemedText>
                  </Pressable>
                )}
              </View>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.resultsContent,
                { paddingBottom: insets.bottom + spacing.xxl },
              ]}
            >
              {/* Option to clear selection in select mode */}
              {mode === 'select' &&
              selectedPlaceId !== null &&
              trimmedQuery.length === 0 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    onSelectSaved?.(null);
                    onClose();
                  }}
                  style={[
                    styles.resultRow,
                    { borderBottomColor: colors.divider },
                  ]}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    <MaterialIcons
                      name="close"
                      size={17}
                      color={colors.inkMuted}
                    />
                  </View>
                  <View style={styles.resultTextCol}>
                    <ThemedText variant="subhead" tone="muted">
                      No place linked
                    </ThemedText>
                  </View>
                </Pressable>
              ) : null}

              {/* Saved Places Section */}
              {matchingSavedPlaces.length > 0 ? (
                <View style={styles.section}>
                  <ThemedText
                    variant="overline"
                    tone="faint"
                    style={styles.sectionLabel}
                  >
                    Saved Places
                  </ThemedText>
                  {matchingSavedPlaces.map((place) => {
                    const active = selectedPlaceId === place.id;
                    const subtitle =
                      place.placeType === 'online_store'
                        ? place.websiteUrl
                          ? formatDisplayHost(place.websiteUrl)
                          : 'Online Store'
                        : [
                            formatPlaceTypeLabel(place.placeType),
                            place.address,
                            place.city,
                          ]
                            .filter(Boolean)
                            .join(' · ');

                    return (
                      <Pressable
                        key={place.id}
                        accessibilityRole="button"
                        onPress={() => {
                          if (onSelectSaved) {
                            onSelectSaved(place);
                            onClose();
                          }
                        }}
                        style={({ pressed }) => [
                          styles.resultRow,
                          {
                            borderBottomColor: colors.divider,
                            opacity: pressed ? 0.7 : 1,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.iconCircle,
                            {
                              backgroundColor: active
                                ? colors.chipActiveBackground
                                : colors.surfaceSubtle,
                            },
                          ]}
                        >
                          <MaterialIcons
                            name={iconForPlaceType(place.placeType)}
                            size={17}
                            color={
                              active
                                ? colors.chipActiveForeground
                                : colors.inkMuted
                            }
                          />
                        </View>
                        <View style={styles.resultTextCol}>
                          <ThemedText variant="headline" numberOfLines={1}>
                            {place.name}
                          </ThemedText>
                          {subtitle ? (
                            <ThemedText
                              variant="caption"
                              tone="muted"
                              numberOfLines={1}
                            >
                              {subtitle}
                            </ThemedText>
                          ) : null}
                        </View>
                        {mode === 'select' && active ? (
                          <MaterialIcons
                            name="check"
                            size={18}
                            color={colors.ink}
                          />
                        ) : mode === 'create' ? (
                          <View
                            style={[
                              styles.savedPill,
                              { backgroundColor: colors.surfaceSubtle },
                            ]}
                          >
                            <ThemedText variant="caption" tone="muted">
                              Saved
                            </ThemedText>
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {/* OpenStreetMap Suggestions Section */}
              {trimmedQuery.length >= 3 ? (
                <View style={styles.section}>
                  <ThemedText
                    variant="overline"
                    tone="faint"
                    style={styles.sectionLabel}
                  >
                    Map Results
                  </ThemedText>

                  {searchingMap && mapResults.length === 0 ? (
                    <View style={styles.statusRow}>
                      <ActivityIndicator size="small" color={colors.inkMuted} />
                      <ThemedText variant="caption" tone="muted">
                        Searching OpenStreetMap...
                      </ThemedText>
                    </View>
                  ) : mapSearchFailed ? (
                    <View style={styles.statusRow}>
                      <MaterialIcons
                        name="cloud-off"
                        size={16}
                        color={colors.inkFaint}
                      />
                      <ThemedText variant="caption" tone="muted">
                        Map search unavailable right now. Add it manually below.
                      </ThemedText>
                    </View>
                  ) : hasSearchedMap && mapResults.length === 0 ? (
                    <View style={styles.statusRow}>
                      <ThemedText variant="caption" tone="muted">
                        {`No map matches found for "${trimmedQuery}". You can add it as-is below.`}
                      </ThemedText>
                    </View>
                  ) : (
                    mapResults.map((item) => (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        onPress={() => openConfirmFromSuggestion(item)}
                        style={({ pressed }) => [
                          styles.resultRow,
                          {
                            borderBottomColor: colors.divider,
                            opacity: pressed ? 0.7 : 1,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.iconCircle,
                            { backgroundColor: colors.surfaceSubtle },
                          ]}
                        >
                          <MaterialIcons
                            name={iconForPlaceType(item.placeType)}
                            size={17}
                            color={colors.inkMuted}
                          />
                        </View>
                        <View style={styles.resultTextCol}>
                          <ThemedText variant="headline" numberOfLines={1}>
                            {item.name}
                          </ThemedText>
                          <ThemedText
                            variant="caption"
                            tone="muted"
                            numberOfLines={1}
                          >
                            {[
                              formatPlaceTypeLabel(item.placeType),
                              item.subtitle,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </ThemedText>
                        </View>
                        <MaterialIcons
                          name="chevron-right"
                          size={18}
                          color={colors.inkFaint}
                        />
                      </Pressable>
                    ))
                  )}
                </View>
              ) : null}

              {/* Always-available Custom Fallback Section */}
              <View style={styles.section}>
                <ThemedText
                  variant="overline"
                  tone="faint"
                  style={styles.sectionLabel}
                >
                  Add Custom
                </ThemedText>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => openConfirmManual('restaurant')}
                  style={({ pressed }) => [
                    styles.resultRow,
                    {
                      borderBottomColor: colors.divider,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    <MaterialIcons
                      name="add-location-alt"
                      size={18}
                      color={colors.ink}
                    />
                  </View>
                  <View style={styles.resultTextCol}>
                    <ThemedText variant="headline" numberOfLines={1}>
                      {trimmedQuery
                        ? `Add "${trimmedQuery}" as a place`
                        : 'Add a place manually'}
                    </ThemedText>
                    <ThemedText variant="caption" tone="muted">
                      Restaurant, bar, cafe, bakery, or local shop
                    </ThemedText>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={18}
                    color={colors.inkFaint}
                  />
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => openConfirmManual('online_store')}
                  style={({ pressed }) => [
                    styles.resultRow,
                    {
                      borderBottomColor: colors.divider,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    <MaterialIcons
                      name="language"
                      size={18}
                      color={colors.ink}
                    />
                  </View>
                  <View style={styles.resultTextCol}>
                    <ThemedText variant="headline" numberOfLines={1}>
                      {trimmedQuery
                        ? `Add "${trimmedQuery}" as an online store`
                        : 'Add an online store'}
                    </ThemedText>
                    <ThemedText variant="caption" tone="muted">
                      Website store (e.g. Beerwulf, specialty roaster)
                    </ThemedText>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={18}
                    color={colors.inkFaint}
                  />
                </Pressable>
              </View>
            </ScrollView>
          </View>
        ) : (
          /* Quick Confirmation / Custom Place Details Card */
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[
              styles.confirmContent,
              { paddingBottom: insets.bottom + spacing.xxl },
            ]}
          >
            {draft.fromMap && draft.latitude !== null ? (
              <View
                style={[
                  styles.mapSourcePill,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.divider,
                  },
                ]}
              >
                <MaterialIcons name="place" size={15} color={colors.inkMuted} />
                <ThemedText variant="caption" tone="muted">
                  {`Pre-filled from map (${draft.latitude.toFixed(4)}, ${draft.longitude?.toFixed(4)})`}
                </ThemedText>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <ThemedText variant="subhead" tone="muted">
                Name
              </ThemedText>
              <TextInput
                value={draft.name}
                onChangeText={(text) =>
                  setDraft((prev) => ({ ...prev, name: text }))
                }
                placeholder="e.g. Osteria Mozza or Beerwulf"
                placeholderTextColor={colors.inkFaint}
                autoFocus={!draft.name.trim()}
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

            <View style={styles.fieldGroup}>
              <ThemedText variant="subhead" tone="muted">
                Type
              </ThemedText>
              <View style={styles.chipWrap}>
                {PLACE_TYPE_OPTIONS.map((type) => {
                  const active = draft.placeType === type;
                  return (
                    <Pressable
                      key={type}
                      accessibilityRole="button"
                      onPress={() =>
                        setDraft((prev) => ({ ...prev, placeType: type }))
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
                        {formatPlaceTypeLabel(type)}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {draft.placeType === 'online_store' ? (
              <View style={styles.fieldGroup}>
                <ThemedText variant="subhead" tone="muted">
                  Website URL
                </ThemedText>
                <TextInput
                  value={draft.websiteUrl}
                  onChangeText={(text) =>
                    setDraft((prev) => ({ ...prev, websiteUrl: text }))
                  }
                  placeholder="https://www.beerwulf.com"
                  placeholderTextColor={colors.inkFaint}
                  autoCapitalize="none"
                  keyboardType="url"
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
            ) : (
              <>
                <View style={styles.fieldGroup}>
                  <ThemedText variant="subhead" tone="muted">
                    Address (optional)
                  </ThemedText>
                  <TextInput
                    value={draft.address}
                    onChangeText={(text) =>
                      setDraft((prev) => ({ ...prev, address: text }))
                    }
                    placeholder="Street & number"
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

                <View style={styles.fieldGroup}>
                  <ThemedText variant="subhead" tone="muted">
                    City (optional)
                  </ThemedText>
                  <TextInput
                    value={draft.city}
                    onChangeText={(text) =>
                      setDraft((prev) => ({ ...prev, city: text }))
                    }
                    placeholder="City"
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

                <View style={styles.fieldGroup}>
                  <ThemedText variant="subhead" tone="muted">
                    Website URL (optional)
                  </ThemedText>
                  <TextInput
                    value={draft.websiteUrl}
                    onChangeText={(text) =>
                      setDraft((prev) => ({ ...prev, websiteUrl: text }))
                    }
                    placeholder="https://..."
                    placeholderTextColor={colors.inkFaint}
                    autoCapitalize="none"
                    keyboardType="url"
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

                <Pressable
                  accessibilityRole="button"
                  onPress={handleUseGpsInConfirm}
                  disabled={locatingDraft}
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
                    {locatingDraft
                      ? 'Getting current location...'
                      : draft.latitude !== null
                        ? `GPS tagged (${draft.latitude.toFixed(4)}, ${draft.longitude?.toFixed(4)})`
                        : 'Use current GPS location'}
                  </ThemedText>
                </Pressable>
              </>
            )}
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
  headerAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 64,
    paddingVertical: 4,
  },
  headerSpacer: {
    minWidth: 64,
  },
  saveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.sm,
    borderCurve: 'continuous',
    minWidth: 64,
    alignItems: 'center',
  },
  saveBtnText: {
    fontWeight: '600',
  },
  errorBanner: {
    marginHorizontal: spacing.screen,
    marginTop: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
  },
  body: {
    flex: 1,
  },
  searchSection: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.base,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    height: 46,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  biasRow: {
    paddingTop: 4,
  },
  biasBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
  },
  resultsContent: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    gap: spacing.lg,
  },
  section: {
    gap: 2,
  },
  sectionLabel: {
    marginBottom: 4,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  savedPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  confirmContent: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
    gap: spacing.base,
  },
  mapSourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  fieldGroup: {
    gap: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    fontSize: 14,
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
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingVertical: 11,
    marginTop: spacing.xs,
  },
});
