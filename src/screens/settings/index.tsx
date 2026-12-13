import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import type { BackupRestoreMode } from '@/db';
import { useFoodieDb } from '@/db/database-provider';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing, type ThemePreference } from '@/theme';
import {
  applyPickedBackupArchive,
  exportBackupZipToShare,
  pickBackupZipArchive,
  saveBackupZipToDevice,
  type PickedBackupArchive,
} from '@/utils/backup-zip';
import { formatShortDate } from '@/utils/format';

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function SettingsScreen() {
  const { colors, preference, setPreference, resolvedScheme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useFoodieDb();

  const [busyAction, setBusyAction] = useState<
    'save' | 'share' | 'import' | null
  >(null);
  const [pendingArchive, setPendingArchive] =
    useState<PickedBackupArchive | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSaveToDevice = async () => {
    setBusyAction('save');
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const result = await saveBackupZipToDevice(db.driver);
      if (result) {
        setStatusMessage(
          `Saved ${result.fileName} to ${result.folderName} (${result.stats.reviewCount} reviews, ${result.stats.placeCount} places, ${result.stats.photoCount} photos).`,
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save backup archive',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareBackup = async () => {
    setBusyAction('share');
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const result = await exportBackupZipToShare(db.driver);
      setStatusMessage(
        `Prepared ${result.fileName} (${result.stats.reviewCount} reviews, ${result.stats.placeCount} places, ${result.stats.photoCount} photos).`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not share backup archive',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handlePickBackup = async () => {
    setBusyAction('import');
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const picked = await pickBackupZipArchive();
      if (picked) {
        setPendingArchive(picked);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not read backup archive',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const executeRestore = async (mode: BackupRestoreMode) => {
    if (!pendingArchive) {
      return;
    }
    setBusyAction('import');
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const result = await applyPickedBackupArchive(
        db.driver,
        pendingArchive.zipBytes,
        mode,
      );
      const restoredTheme = await db.settings.getThemePreference();
      setPreference(restoredTheme);
      setPendingArchive(null);
      setStatusMessage(
        `${mode === 'replace' ? 'Replaced local data' : 'Merged backup'}: ${result.stats.reviewCount} reviews, ${result.stats.placeCount} places, ${result.restoredPhotos} photos restored.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not restore backup archive',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmReplace = () => {
    Alert.alert(
      'Replace all local data?',
      'This will overwrite your current reviews, places, categories, order sources, and local photos with the contents of this backup archive.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Replace All',
          style: 'destructive',
          onPress: () => {
            void executeRestore('replace');
          },
        },
      ],
    );
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + spacing.base,
          paddingBottom: spacing.xxl,
        },
      ]}
    >
      <View style={styles.headerRow}>
        <ThemedText variant="screenTitle">Settings</ThemedText>
      </View>

      {/* Appearance */}
      <View style={styles.section}>
        <ThemedText variant="overline" tone="faint">
          Appearance
        </ThemedText>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.divider,
            },
          ]}
        >
          <View style={styles.themeRow}>
            {THEME_OPTIONS.map((option) => {
              const selected = preference === option.value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityLabel={`${option.label} theme`}
                  accessibilityState={{ selected }}
                  onPress={() => setPreference(option.value)}
                  style={({ pressed }) => [
                    styles.themeButton,
                    {
                      backgroundColor: selected
                        ? colors.chipActiveBackground
                        : colors.surfaceSubtle,
                      opacity: pressed ? 0.78 : 1,
                    },
                  ]}
                >
                  <ThemedText
                    variant="subhead"
                    tone={selected ? 'chipActiveForeground' : 'chipForeground'}
                    style={styles.themeLabel}
                  >
                    {option.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
          <ThemedText variant="caption" tone="muted">
            Active palette:{' '}
            {resolvedScheme === 'dark' ? 'Dark (Obsidian)' : 'Light (Alabaster)'}
          </ThemedText>
        </View>
      </View>

      {/* Customization */}
      <View style={styles.section}>
        <ThemedText variant="overline" tone="faint">
          Customization
        </ThemedText>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.divider,
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Manage categories and sub-categories"
            onPress={() => router.push('/settings/categories')}
            style={({ pressed }) => [
              styles.navRow,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.rowTextCol}>
              <ThemedText variant="body">Categories & Sub-categories</ThemedText>
              <ThemedText variant="caption" tone="muted">
                Edit hierarchy and category-specific fields
              </ThemedText>
            </View>
            <MaterialIcons
              name="chevron-right"
              size={20}
              color={colors.inkFaint}
            />
          </Pressable>

          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Manage order sources"
            onPress={() => router.push('/settings/order-sources')}
            style={({ pressed }) => [
              styles.navRow,
              { opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <View style={styles.rowTextCol}>
              <ThemedText variant="body">Order Sources</ThemedText>
              <ThemedText variant="caption" tone="muted">
                Delivery platforms and purchase channels
              </ThemedText>
            </View>
            <MaterialIcons
              name="chevron-right"
              size={20}
              color={colors.inkFaint}
            />
          </Pressable>
        </View>
      </View>

      {/* Local Backup & Restore (.zip) */}
      <View style={styles.section}>
        <ThemedText variant="overline" tone="faint">
          Local Backup & Restore
        </ThemedText>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.divider,
            },
          ]}
        >
          <ThemedText variant="caption" tone="muted">
            All data stays on this device. Save a portable .zip archive
            containing your database (backup.json) and all saved review photos
            directly to a device folder, or share it elsewhere.
          </ThemedText>

          <View style={styles.backupActionsRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save backup zip to device"
              disabled={busyAction !== null}
              onPress={handleSaveToDevice}
              style={({ pressed }) => [
                styles.primaryBackupBtn,
                {
                  backgroundColor: colors.accent,
                  opacity: busyAction !== null ? 0.5 : pressed ? 0.8 : 1,
                },
              ]}
            >
              {busyAction === 'save' ? (
                <ActivityIndicator
                  size="small"
                  color={colors.accentForeground}
                />
              ) : (
                <MaterialIcons
                  name="save-alt"
                  size={17}
                  color={colors.accentForeground}
                />
              )}
              <ThemedText
                variant="caption"
                tone="accentForeground"
                style={styles.backupBtnText}
              >
                Save to device
              </ThemedText>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Import backup zip"
              disabled={busyAction !== null}
              onPress={handlePickBackup}
              style={({ pressed }) => [
                styles.secondaryBackupBtn,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.divider,
                  opacity: busyAction !== null ? 0.5 : pressed ? 0.8 : 1,
                },
              ]}
            >
              {busyAction === 'import' && !pendingArchive ? (
                <ActivityIndicator size="small" color={colors.ink} />
              ) : (
                <MaterialIcons name="unarchive" size={17} color={colors.ink} />
              )}
              <ThemedText variant="caption" style={styles.backupBtnText}>
                Import .zip
              </ThemedText>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share backup zip"
            disabled={busyAction !== null}
            onPress={handleShareBackup}
            style={({ pressed }) => [
              styles.shareRowBtn,
              {
                borderColor: colors.divider,
                opacity: busyAction !== null ? 0.5 : pressed ? 0.72 : 1,
              },
            ]}
          >
            {busyAction === 'share' ? (
              <ActivityIndicator size="small" color={colors.inkMuted} />
            ) : (
              <MaterialIcons name="share" size={16} color={colors.inkMuted} />
            )}
            <ThemedText variant="caption" tone="muted" style={styles.backupBtnText}>
              Share .zip via another app
            </ThemedText>
          </Pressable>

          {pendingArchive ? (
            <View
              style={[
                styles.previewBox,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.divider,
                },
              ]}
            >
              <View style={styles.previewHeader}>
                <ThemedText variant="subhead" style={styles.themeLabel}>
                  Ready to restore
                </ThemedText>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPendingArchive(null)}
                  disabled={busyAction !== null}
                >
                  <ThemedText variant="caption" tone="muted">
                    Cancel
                  </ThemedText>
                </Pressable>
              </View>

              <ThemedText variant="caption" tone="muted">
                {(() => {
                  const parsed = Date.parse(pendingArchive.stats.exportedAt);
                  return Number.isFinite(parsed)
                    ? `${pendingArchive.fileName} (${formatShortDate(parsed)})`
                    : pendingArchive.fileName;
                })()}
              </ThemedText>

              <ThemedText variant="caption" tone="faint">
                {`${pendingArchive.stats.reviewCount} reviews · ${pendingArchive.stats.placeCount} places · ${pendingArchive.stats.photoCount} photos`}
              </ThemedText>

              <View style={styles.backupActionsRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Merge backup into existing data"
                  disabled={busyAction !== null}
                  onPress={() => void executeRestore('merge')}
                  style={[
                    styles.primaryBackupBtn,
                    {
                      backgroundColor: colors.accent,
                      opacity: busyAction !== null ? 0.5 : 1,
                    },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    tone="accentForeground"
                    style={styles.backupBtnText}
                  >
                    Merge
                  </ThemedText>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Replace all local data with backup"
                  disabled={busyAction !== null}
                  onPress={handleConfirmReplace}
                  style={[
                    styles.secondaryBackupBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.destructive,
                      opacity: busyAction !== null ? 0.5 : 1,
                    },
                  ]}
                >
                  <ThemedText
                    variant="caption"
                    tone="destructive"
                    style={styles.backupBtnText}
                  >
                    Replace All
                  </ThemedText>
                </Pressable>
              </View>
            </View>
          ) : null}

          {statusMessage ? (
            <ThemedText variant="caption" tone="muted" selectable>
              {statusMessage}
            </ThemedText>
          ) : null}

          {errorMessage ? (
            <ThemedText variant="caption" tone="destructive" selectable>
              {errorMessage}
            </ThemedText>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.screen,
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  section: {
    gap: spacing.sm,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.base,
    gap: spacing.md,
  },
  themeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  themeButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
  },
  themeLabel: {
    fontWeight: '600',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  rowTextCol: {
    flex: 1,
    gap: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  backupActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  primaryBackupBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  secondaryBackupBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  backupBtnText: {
    fontWeight: '600',
  },
  shareRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
