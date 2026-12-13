import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import type { OrderSourceRecord } from '@/db';
import { useFoodieDb } from '@/db/database-provider';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';

export function OrderSourcesSettingsScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useFoodieDb();

  const [sources, setSources] = useState<OrderSourceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSources = useCallback(async () => {
    try {
      setErrorMessage(null);
      const list = await db.orderSources.listAll();
      setSources(list);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load order sources',
      );
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadSources();
    }, [loadSources]),
  );

  const handleAdd = async () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      setErrorMessage('Enter an order source name first.');
      return;
    }
    try {
      setErrorMessage(null);
      await db.orderSources.create(trimmed);
      setNewName('');
      await loadSources();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not add order source',
      );
    }
  };

  const handleDelete = (source: OrderSourceRecord) => {
    Alert.alert(
      'Delete order source',
      `Remove "${source.name}"? Existing reviews will keep their entries with this source cleared.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setErrorMessage(null);
              await db.orderSources.delete(source.id);
              await loadSources();
            } catch (err) {
              setErrorMessage(
                err instanceof Error
                  ? err.message
                  : 'Could not delete order source',
              );
            }
          },
        },
      ],
    );
  };

  return (
    <KeyboardAvoidingView
      style={[
        styles.root,
        { backgroundColor: colors.background, paddingTop: insets.top },
      ]}
      behavior="height"
    >
      <View style={[styles.topBar, { borderBottomColor: colors.divider }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backBtn}
        >
          <MaterialIcons name="arrow-back" size={20} color={colors.ink} />
          <ThemedText variant="subhead">Settings</ThemedText>
        </Pressable>

        <ThemedText variant="headline">Order Sources</ThemedText>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing.xxl },
        ]}
      >
        <ThemedText variant="caption" tone="muted">
          Order sources track generic delivery apps and purchase channels (such
          as Uber Eats, Glovo, Amazon, or Online Store). Specific online stores
          are saved under Places.
        </ThemedText>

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
            <ThemedText variant="caption" tone="destructive">
              {errorMessage}
            </ThemedText>
          </View>
        ) : null}

        <View style={styles.addRow}>
          <TextInput
            value={newName}
            onChangeText={setNewName}
            placeholder="Add platform (e.g. Wolt, Deliveroo)"
            placeholderTextColor={colors.inkFaint}
            returnKeyType="done"
            onSubmitEditing={handleAdd}
            style={[
              styles.input,
              {
                backgroundColor: colors.surface,
                borderColor: colors.divider,
                color: colors.ink,
              },
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add order source"
            onPress={handleAdd}
            style={[styles.addBtn, { backgroundColor: colors.accent }]}
          >
            <ThemedText
              variant="caption"
              tone="accentForeground"
              style={styles.addBtnText}
            >
              Add
            </ThemedText>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.inkMuted} />
          </View>
        ) : (
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderColor: colors.divider,
              },
            ]}
          >
            {sources.map((src, index) => (
              <View
                key={src.id}
                style={[
                  styles.row,
                  index > 0
                    ? {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: colors.divider,
                      }
                    : undefined,
                ]}
              >
                <ThemedText variant="body">{src.name}</ThemedText>
                {src.isSystem ? (
                  <ThemedText variant="caption" tone="faint">
                    Built-in
                  </ThemedText>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${src.name}`}
                    onPress={() => handleDelete(src)}
                    hitSlop={8}
                  >
                    <MaterialIcons
                      name="delete-outline"
                      size={19}
                      color={colors.destructive}
                    />
                  </Pressable>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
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
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  headerSpacer: {
    width: 64,
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.base,
    gap: spacing.base,
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    fontSize: 14,
  },
  addBtn: {
    paddingHorizontal: spacing.base,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  addBtnText: {
    fontWeight: '600',
  },
  centered: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md + 2,
  },
});
