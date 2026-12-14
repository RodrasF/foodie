import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import type { OrderSourceRecord } from '@/db';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';

export interface OrderSourceSheetProps {
  visible: boolean;
  orderSources: OrderSourceRecord[];
  selectedOrderSourceId: string | null;
  onSelect: (orderSourceId: string | null) => void;
  onCreateOrderSource: (name: string) => Promise<void>;
  onClose: () => void;
}

export function OrderSourceSheet({
  visible,
  orderSources,
  selectedOrderSourceId,
  onSelect,
  onCreateOrderSource,
  onClose,
}: OrderSourceSheetProps) {
  const { colors } = useAppTheme();
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customName, setCustomName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleClose = () => {
    setShowCustomInput(false);
    setCustomName('');
    onClose();
  };

  const handleCreate = async () => {
    const trimmed = customName.trim();
    if (!trimmed || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      await onCreateOrderSource(trimmed);
      setCustomName('');
      setShowCustomInput(false);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView style={styles.overlay} behavior="height">
        <Pressable
          accessibilityLabel="Close ordered via sheet"
          style={[styles.scrim, { backgroundColor: colors.scrim }]}
          onPress={handleClose}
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
              <ThemedText variant="headline">Ordered via</ThemedText>
              <Pressable accessibilityRole="button" onPress={handleClose}>
                <ThemedText variant="subhead" tone="muted">
                  Close
                </ThemedText>
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.chipWrap}>
              {orderSources.map((src) => {
                const active = selectedOrderSourceId === src.id;
                return (
                  <Pressable
                    key={src.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      onSelect(active ? null : src.id);
                      handleClose();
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
                      {src.name}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <View
              style={[
                styles.customSection,
                { borderTopColor: colors.divider },
              ]}
            >
              {showCustomInput ? (
                <View style={styles.inlineRow}>
                  <TextInput
                    value={customName}
                    onChangeText={setCustomName}
                    placeholder="e.g. Wolt, Deliveroo"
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
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleCreate}
                    disabled={submitting}
                    style={[
                      styles.addBtn,
                      {
                        backgroundColor: colors.accent,
                        opacity: submitting ? 0.5 : 1,
                      },
                    ]}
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
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowCustomInput(true)}
                  style={styles.customTrigger}
                >
                  <ThemedText variant="caption" style={styles.customTriggerText}>
                    + Add custom order source
                  </ThemedText>
                </Pressable>
              )}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
    maxHeight: '72%',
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
    gap: spacing.base,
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
  customSection: {
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  customTrigger: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
  },
  customTriggerText: {
    fontWeight: '600',
  },
  inlineRow: {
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
    paddingVertical: 10,
    fontSize: 14,
  },
  addBtn: {
    paddingHorizontal: spacing.base,
    paddingVertical: 11,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  addBtnText: {
    fontWeight: '600',
  },
});
