import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing, type ThemePreference } from '@/theme';

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function SettingsScreen() {
  const { colors, preference, setPreference, resolvedScheme } = useAppTheme();
  const insets = useSafeAreaInsets();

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
            Active palette: {resolvedScheme === 'dark' ? 'Dark (Obsidian)' : 'Light (Alabaster)'}
          </ThemedText>
        </View>
      </View>

      <View style={styles.section}>
        <ThemedText variant="overline" tone="faint">
          Data & Customization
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
          <View style={styles.row}>
            <ThemedText variant="body">Categories & Sub-categories</ThemedText>
            <ThemedText variant="caption" tone="faint">
              Coming next
            </ThemedText>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.divider }]} />
          <View style={styles.row}>
            <ThemedText variant="body">Order Sources</ThemedText>
            <ThemedText variant="caption" tone="faint">
              Coming next
            </ThemedText>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.divider }]} />
          <View style={styles.row}>
            <ThemedText variant="body">Backup & Restore (.zip)</ThemedText>
            <ThemedText variant="caption" tone="faint">
              Coming next
            </ThemedText>
          </View>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
});
