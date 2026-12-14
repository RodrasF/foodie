import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import type { CategoryNode } from '@/db';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';

export interface CategoryPickerSheetProps {
  visible: boolean;
  title?: string;
  categoriesTree: CategoryNode[];
  selectedParentId: string | null;
  selectedSubId: string | null;
  onSelect: (parentId: string, subId: string | null) => void;
  onClose: () => void;
}

export function CategoryPickerSheet({
  visible,
  title = 'Select Category',
  categoriesTree,
  selectedParentId,
  selectedSubId,
  onSelect,
  onClose,
}: CategoryPickerSheetProps) {
  const { colors } = useAppTheme();
  const activeParent =
    categoriesTree.find((c) => c.id === selectedParentId) ?? null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityLabel="Close category sheet"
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
              <ThemedText variant="headline">{title}</ThemedText>
              <Pressable accessibilityRole="button" onPress={onClose}>
                <ThemedText variant="subhead" tone="muted">
                  Done
                </ThemedText>
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.section}>
              <ThemedText variant="overline" tone="faint">
                Category
              </ThemedText>
              <View style={styles.chipWrap}>
                {categoriesTree.map((cat) => {
                  const active = selectedParentId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        onSelect(cat.id, null);
                        if (cat.children.length === 0) {
                          onClose();
                        }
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
                        tone={
                          active ? 'chipActiveForeground' : 'chipForeground'
                        }
                        style={styles.chipText}
                      >
                        {cat.name}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {activeParent && activeParent.children.length > 0 ? (
              <View
                style={[
                  styles.section,
                  styles.subSection,
                  { borderTopColor: colors.divider },
                ]}
              >
                <View style={styles.subHeaderRow}>
                  <MaterialIcons
                    name="subdirectory-arrow-right"
                    size={16}
                    color={colors.inkMuted}
                  />
                  <ThemedText variant="overline" tone="faint">
                    {activeParent.name} sub-category (optional)
                  </ThemedText>
                </View>

                <View style={styles.chipWrap}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: selectedSubId === null }}
                    onPress={() => {
                      onSelect(activeParent.id, null);
                      onClose();
                    }}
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

                  {activeParent.children.map((sub) => {
                    const active = selectedSubId === sub.id;
                    return (
                      <Pressable
                        key={sub.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          onSelect(activeParent.id, sub.id);
                          onClose();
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
                          tone={
                            active ? 'chipActiveForeground' : 'chipForeground'
                          }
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
    maxHeight: '78%',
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
    paddingTop: spacing.base,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  section: {
    gap: spacing.sm,
  },
  subSection: {
    paddingTop: spacing.base,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  subHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
  chipText: {
    fontWeight: '500',
  },
});
