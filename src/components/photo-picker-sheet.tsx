import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import type { ReviewPhotoInput } from '@/db';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';
import { resolvePhotoUri } from '@/utils/photo-storage';

export interface PhotoPickerSheetProps {
  visible: boolean;
  photos: ReviewPhotoInput[];
  busy?: boolean;
  errorMessage?: string | null;
  onAddPhotos: (mode: 'library' | 'camera') => Promise<void> | void;
  onRemovePhoto: (index: number) => void;
  onClose: () => void;
}

export function PhotoPickerSheet({
  visible,
  photos,
  busy = false,
  errorMessage,
  onAddPhotos,
  onRemovePhoto,
  onClose,
}: PhotoPickerSheetProps) {
  const { colors } = useAppTheme();
  const hasPhotos = photos.length > 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Close photos sheet"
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
              <View style={styles.headerTitleRow}>
                <ThemedText variant="headline">
                  {hasPhotos ? `Photos (${photos.length})` : 'Add Photos'}
                </ThemedText>
                {busy ? (
                  <ActivityIndicator size="small" color={colors.inkMuted} />
                ) : null}
              </View>
              <Pressable accessibilityRole="button" onPress={onClose}>
                <ThemedText variant="subhead" tone="muted">
                  {hasPhotos ? 'Done' : 'Close'}
                </ThemedText>
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {errorMessage ? (
              <View
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.destructive,
                  },
                ]}
              >
                <ThemedText variant="caption" tone="destructive" selectable>
                  {errorMessage}
                </ThemedText>
              </View>
            ) : null}

            {hasPhotos ? (
              <>
                <View style={styles.photoGrid}>
                  {photos.map((photo, index) => (
                    <View
                      key={`${photo.relativePath}-${index}`}
                      style={[
                        styles.gridTile,
                        { backgroundColor: colors.surfaceSubtle },
                      ]}
                    >
                      <Image
                        source={{ uri: resolvePhotoUri(photo.relativePath) }}
                        style={styles.gridImg}
                        contentFit="cover"
                      />
                      {index === 0 && photos.length > 1 ? (
                        <View style={styles.coverBadge}>
                          <ThemedText
                            variant="caption"
                            style={styles.coverBadgeText}
                          >
                            Cover
                          </ThemedText>
                        </View>
                      ) : null}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove photo ${index + 1}`}
                        hitSlop={6}
                        onPress={() => onRemovePhoto(index)}
                        style={styles.removeBtn}
                      >
                        <MaterialIcons name="close" size={15} color="#FFFFFF" />
                      </Pressable>
                    </View>
                  ))}
                </View>

                <View
                  style={[
                    styles.addMoreSection,
                    { borderTopColor: colors.divider },
                  ]}
                >
                  <ThemedText variant="overline" tone="faint">
                    Add more
                  </ThemedText>
                  <View style={styles.addMoreRow}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Choose from library"
                      disabled={busy}
                      onPress={() => onAddPhotos('library')}
                      style={({ pressed }) => [
                        styles.addMoreButton,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: colors.divider,
                          opacity: busy ? 0.5 : pressed ? 0.78 : 1,
                        },
                      ]}
                    >
                      <MaterialIcons
                        name="photo-library"
                        size={18}
                        color={colors.ink}
                      />
                      <ThemedText
                        variant="caption"
                        style={styles.addMoreButtonText}
                      >
                        From Library
                      </ThemedText>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Take photo with camera"
                      disabled={busy}
                      onPress={() => onAddPhotos('camera')}
                      style={({ pressed }) => [
                        styles.addMoreButton,
                        {
                          backgroundColor: colors.surfaceSubtle,
                          borderColor: colors.divider,
                          opacity: busy ? 0.5 : pressed ? 0.78 : 1,
                        },
                      ]}
                    >
                      <MaterialIcons
                        name="photo-camera"
                        size={18}
                        color={colors.ink}
                      />
                      <ThemedText
                        variant="caption"
                        style={styles.addMoreButtonText}
                      >
                        Take Photo
                      </ThemedText>
                    </Pressable>
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.actionList}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Choose from library"
                  disabled={busy}
                  onPress={() => onAddPhotos('library')}
                  style={({ pressed }) => [
                    styles.actionRow,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.divider,
                      opacity: busy ? 0.5 : pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.actionIconWrap,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    <MaterialIcons
                      name="photo-library"
                      size={20}
                      color={colors.ink}
                    />
                  </View>
                  <View style={styles.actionTextCol}>
                    <ThemedText variant="subhead" style={styles.actionTitle}>
                      Choose from Library
                    </ThemedText>
                    <ThemedText variant="caption" tone="muted">
                      Select one or more photos
                    </ThemedText>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={20}
                    color={colors.inkFaint}
                  />
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Take photo with camera"
                  disabled={busy}
                  onPress={() => onAddPhotos('camera')}
                  style={({ pressed }) => [
                    styles.actionRow,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.divider,
                      opacity: busy ? 0.5 : pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.actionIconWrap,
                      { backgroundColor: colors.surfaceSubtle },
                    ]}
                  >
                    <MaterialIcons
                      name="photo-camera"
                      size={20}
                      color={colors.ink}
                    />
                  </View>
                  <View style={styles.actionTextCol}>
                    <ThemedText variant="subhead" style={styles.actionTitle}>
                      Take Photo
                    </ThemedText>
                    <ThemedText variant="caption" tone="muted">
                      Capture a new photo with your camera
                    </ThemedText>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={20}
                    color={colors.inkFaint}
                  />
                </Pressable>
              </View>
            )}
          </ScrollView>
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
    maxHeight: '82%',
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
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.base,
    paddingBottom: spacing.xl,
    gap: spacing.base,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
  },
  actionList: {
    gap: spacing.sm,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  actionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.sm + 2,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  actionTitle: {
    fontWeight: '600',
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  gridTile: {
    width: '31%',
    aspectRatio: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
    position: 'relative',
  },
  gridImg: {
    width: '100%',
    height: '100%',
  },
  coverBadge: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
  coverBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '600',
  },
  removeBtn: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addMoreSection: {
    paddingTop: spacing.base,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  addMoreRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  addMoreButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  addMoreButtonText: {
    fontWeight: '600',
  },
});
