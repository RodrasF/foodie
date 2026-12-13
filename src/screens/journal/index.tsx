import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { ThemedText } from '@/components/themed-text';
import { useAppTheme } from '@/hooks/use-app-theme';
import { spacing } from '@/theme';

export function JournalScreen() {
  const { colors } = useAppTheme();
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
        <ThemedText variant="screenTitle">Journal</ThemedText>
        <ThemedText variant="caption" tone="muted" style={styles.counter}>
          0 entries
        </ThemedText>
      </View>

      <EmptyState
        title="No food experiences yet"
        message="Your restaurant visits, bar stops, delivery orders, and online finds will appear here once local storage is connected."
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.screen,
    gap: spacing.base,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  counter: {
    fontVariant: ['tabular-nums'],
  },
});
