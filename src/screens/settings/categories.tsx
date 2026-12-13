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
import type {
  CategoryFieldRecord,
  CategoryNode,
  EntryType,
  FieldType,
} from '@/db';
import { useFoodieDb } from '@/db/database-provider';
import { useAppTheme } from '@/hooks/use-app-theme';
import { radius, spacing } from '@/theme';

const FIELD_TYPE_OPTIONS: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'rating', label: '1-5 Scale' },
  { value: 'select', label: 'Choices' },
  { value: 'boolean', label: 'Yes / No' },
];

function slugifyFieldKey(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function formatFieldTypeLabel(fieldType: FieldType): string {
  return (
    FIELD_TYPE_OPTIONS.find((item) => item.value === fieldType)?.label ??
    fieldType
  );
}

export function CategoriesSettingsScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const db = useFoodieDb();

  const [entryType, setEntryType] = useState<EntryType>('item');
  const [tree, setTree] = useState<CategoryNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [expandedParentId, setExpandedParentId] = useState<string | null>(null);
  const [focusedCategoryId, setFocusedCategoryId] = useState<string | null>(
    null,
  );
  const [focusedFields, setFocusedFields] = useState<CategoryFieldRecord[]>([]);

  // New top-level category
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  // New sub-category
  const [newSubName, setNewSubName] = useState('');

  // New dynamic field
  const [showNewField, setShowNewField] = useState(false);
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldType, setFieldType] = useState<FieldType>('text');
  const [fieldUnit, setFieldUnit] = useState('');
  const [fieldOptionsText, setFieldOptionsText] = useState('');

  const loadTree = useCallback(async () => {
    try {
      setErrorMessage(null);
      const nextTree = await db.categories.listTree(entryType);
      setTree(nextTree);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to load categories',
      );
    } finally {
      setLoading(false);
    }
  }, [db, entryType]);

  const loadFocusedFields = useCallback(
    async (categoryId: string | null) => {
      if (!categoryId) {
        setFocusedFields([]);
        return;
      }
      const fields = await db.categories.getEffectiveFields(categoryId);
      setFocusedFields(fields);
    },
    [db],
  );

  useFocusEffect(
    useCallback(() => {
      loadTree();
    }, [loadTree]),
  );

  const handleToggleParent = async (parentId: string) => {
    setErrorMessage(null);
    setShowNewField(false);
    setNewSubName('');
    if (expandedParentId === parentId) {
      setExpandedParentId(null);
      setFocusedCategoryId(null);
      setFocusedFields([]);
      return;
    }
    setExpandedParentId(parentId);
    setFocusedCategoryId(parentId);
    await loadFocusedFields(parentId);
  };

  const handleSelectFocusCategory = async (categoryId: string) => {
    setErrorMessage(null);
    setShowNewField(false);
    setFocusedCategoryId(categoryId);
    await loadFocusedFields(categoryId);
  };

  const handleSwitchEntryType = (nextType: EntryType) => {
    if (nextType === entryType) {
      return;
    }
    setEntryType(nextType);
    setExpandedParentId(null);
    setFocusedCategoryId(null);
    setFocusedFields([]);
    setShowNewCategory(false);
    setShowNewField(false);
    setErrorMessage(null);
  };

  const handleAddParentCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setErrorMessage('Enter a category name first.');
      return;
    }
    try {
      setErrorMessage(null);
      const created = await db.categories.create({
        name: trimmed,
        entryType,
      });
      setNewCategoryName('');
      setShowNewCategory(false);
      await loadTree();
      setExpandedParentId(created.id);
      setFocusedCategoryId(created.id);
      await loadFocusedFields(created.id);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not add category',
      );
    }
  };

  const handleAddSubCategory = async (parentId: string) => {
    const trimmed = newSubName.trim();
    if (!trimmed) {
      setErrorMessage('Enter a sub-category name first.');
      return;
    }
    try {
      setErrorMessage(null);
      const created = await db.categories.create({
        name: trimmed,
        entryType,
        parentCategoryId: parentId,
      });
      setNewSubName('');
      await loadTree();
      setFocusedCategoryId(created.id);
      await loadFocusedFields(created.id);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not add sub-category',
      );
    }
  };

  const handleDeleteCategory = (
    categoryId: string,
    name: string,
    parentId: string | null,
  ) => {
    Alert.alert(
      'Delete category',
      `Delete "${name}"? Categories currently linked to reviews cannot be removed.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setErrorMessage(null);
              await db.categories.delete(categoryId);
              await loadTree();
              if (expandedParentId === categoryId) {
                setExpandedParentId(null);
                setFocusedCategoryId(null);
                setFocusedFields([]);
              } else if (focusedCategoryId === categoryId) {
                setFocusedCategoryId(parentId);
                await loadFocusedFields(parentId);
              }
            } catch (err) {
              setErrorMessage(
                err instanceof Error
                  ? err.message
                  : 'Cannot delete a category that is used by existing reviews.',
              );
            }
          },
        },
      ],
    );
  };

  const handleAddField = async () => {
    if (!focusedCategoryId) {
      return;
    }
    const label = fieldLabel.trim();
    const key = slugifyFieldKey(label);
    if (!label || !key) {
      setErrorMessage('Enter a valid field label.');
      return;
    }

    const options =
      fieldType === 'select'
        ? fieldOptionsText
            .split(',')
            .map((part) => part.trim())
            .filter(Boolean)
        : [];

    if (fieldType === 'select' && options.length === 0) {
      setErrorMessage('Enter at least one comma-separated choice.');
      return;
    }

    try {
      setErrorMessage(null);
      await db.categories.createField({
        categoryId: focusedCategoryId,
        key,
        label,
        fieldType,
        unit: fieldUnit.trim() || null,
        options,
      });
      setFieldLabel('');
      setFieldUnit('');
      setFieldOptionsText('');
      setFieldType('text');
      setShowNewField(false);
      await loadFocusedFields(focusedCategoryId);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not add field',
      );
    }
  };

  const handleDeleteField = (field: CategoryFieldRecord) => {
    Alert.alert(
      'Delete field',
      `Remove "${field.label}" from this category?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setErrorMessage(null);
              await db.categories.deleteField(field.id);
              await loadFocusedFields(focusedCategoryId);
            } catch (err) {
              setErrorMessage(
                err instanceof Error ? err.message : 'Could not delete field',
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
      {/* Top Bar */}
      <View style={[styles.topBar, { borderBottomColor: colors.divider }]}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backBtn}
        >
          <MaterialIcons name="arrow-back" size={20} color={colors.ink} />
          <ThemedText variant="subhead">Settings</ThemedText>
        </Pressable>

        <ThemedText variant="headline">Categories</ThemedText>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add new category"
          onPress={() => setShowNewCategory((prev) => !prev)}
          style={styles.addHeaderBtn}
        >
          <ThemedText variant="caption" style={styles.addHeaderText}>
            {showNewCategory ? 'Close' : '+ New'}
          </ThemedText>
        </Pressable>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing.xxl },
        ]}
      >
        <ThemedText variant="caption" tone="muted">
          Organize up to two levels (Category and Sub-category). Sub-categories
          automatically inherit their parent category fields.
        </ThemedText>

        {/* Entry type segmented switch */}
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
                onPress={() => handleSwitchEntryType(type)}
                style={[
                  styles.segmentBtn,
                  {
                    backgroundColor: active ? colors.surface : 'transparent',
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

        {/* Inline add top-level category */}
        {showNewCategory ? (
          <View
            style={[
              styles.inlineCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.divider,
              },
            ]}
          >
            <ThemedText variant="caption" tone="muted">
              {entryType === 'place'
                ? 'New place category'
                : 'New food or drink category'}
            </ThemedText>
            <View style={styles.inlineRow}>
              <TextInput
                value={newCategoryName}
                onChangeText={setNewCategoryName}
                placeholder={
                  entryType === 'place'
                    ? 'e.g. Bakery, Food Hall'
                    : 'e.g. Tea, Cheese, Snack'
                }
                placeholderTextColor={colors.inkFaint}
                style={[
                  styles.input,
                  styles.flexInput,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.divider,
                    color: colors.ink,
                  },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Create category"
                onPress={handleAddParentCategory}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: colors.accent },
                ]}
              >
                <ThemedText
                  variant="caption"
                  tone="accentForeground"
                  style={styles.btnText}
                >
                  Add
                </ThemedText>
              </Pressable>
            </View>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.inkMuted} />
          </View>
        ) : (
          <View style={styles.list}>
            {tree.map((parent) => {
              const isExpanded = expandedParentId === parent.id;
              const focusedChild =
                parent.children.find((c) => c.id === focusedCategoryId) ?? null;
              const focusedName = focusedChild ? focusedChild.name : parent.name;

              return (
                <View
                  key={parent.id}
                  style={[
                    styles.parentCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.divider,
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isExpanded }}
                    onPress={() => handleToggleParent(parent.id)}
                    style={styles.parentHeader}
                  >
                    <View style={styles.parentTitleCol}>
                      <View style={styles.titleLine}>
                        <ThemedText variant="headline">{parent.name}</ThemedText>
                        {parent.isSystem ? (
                          <ThemedText variant="caption" tone="faint">
                            Built-in
                          </ThemedText>
                        ) : null}
                      </View>
                      <ThemedText variant="caption" tone="muted">
                        {`${parent.children.length} ${
                          parent.children.length === 1
                            ? 'sub-category'
                            : 'sub-categories'
                        }`}
                      </ThemedText>
                    </View>

                    <View style={styles.parentActions}>
                      {!parent.isSystem ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Delete ${parent.name}`}
                          onPress={() =>
                            handleDeleteCategory(parent.id, parent.name, null)
                          }
                          hitSlop={8}
                        >
                          <MaterialIcons
                            name="delete-outline"
                            size={19}
                            color={colors.destructive}
                          />
                        </Pressable>
                      ) : null}
                      <MaterialIcons
                        name={isExpanded ? 'expand-less' : 'expand-more'}
                        size={22}
                        color={colors.inkMuted}
                      />
                    </View>
                  </Pressable>

                  {isExpanded ? (
                    <View
                      style={[
                        styles.expandedBody,
                        { borderTopColor: colors.divider },
                      ]}
                    >
                      {/* Sub-categories selector + inline add */}
                      <View style={styles.subSection}>
                        <ThemedText variant="overline" tone="faint">
                          Sub-categories
                        </ThemedText>

                        <View style={styles.chipWrap}>
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => handleSelectFocusCategory(parent.id)}
                            style={[
                              styles.chip,
                              {
                                backgroundColor:
                                  focusedCategoryId === parent.id
                                    ? colors.chipActiveBackground
                                    : colors.chipBackground,
                              },
                            ]}
                          >
                            <ThemedText
                              variant="caption"
                              tone={
                                focusedCategoryId === parent.id
                                  ? 'chipActiveForeground'
                                  : 'chipForeground'
                              }
                              style={styles.chipText}
                            >
                              {`${parent.name} (Parent)`}
                            </ThemedText>
                          </Pressable>

                          {parent.children.map((child) => {
                            const active = focusedCategoryId === child.id;
                            return (
                              <View key={child.id} style={styles.subChipGroup}>
                                <Pressable
                                  accessibilityRole="button"
                                  onPress={() =>
                                    handleSelectFocusCategory(child.id)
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
                                    tone={
                                      active
                                        ? 'chipActiveForeground'
                                        : 'chipForeground'
                                    }
                                    style={styles.chipText}
                                  >
                                    {child.name}
                                  </ThemedText>
                                </Pressable>
                                {!child.isSystem ? (
                                  <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel={`Delete ${child.name}`}
                                    onPress={() =>
                                      handleDeleteCategory(
                                        child.id,
                                        child.name,
                                        parent.id,
                                      )
                                    }
                                    hitSlop={6}
                                  >
                                    <MaterialIcons
                                      name="close"
                                      size={15}
                                      color={colors.destructive}
                                    />
                                  </Pressable>
                                ) : null}
                              </View>
                            );
                          })}
                        </View>

                        <View style={styles.inlineRow}>
                          <TextInput
                            value={newSubName}
                            onChangeText={setNewSubName}
                            placeholder={`Add ${parent.name.toLowerCase()} sub-category...`}
                            placeholderTextColor={colors.inkFaint}
                            style={[
                              styles.input,
                              styles.flexInput,
                              {
                                backgroundColor: colors.background,
                                borderColor: colors.divider,
                                color: colors.ink,
                              },
                            ]}
                          />
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Add sub-category to ${parent.name}`}
                            onPress={() => handleAddSubCategory(parent.id)}
                            style={[
                              styles.secondaryBtn,
                              {
                                backgroundColor: colors.surfaceSubtle,
                                borderColor: colors.divider,
                              },
                            ]}
                          >
                            <ThemedText variant="caption" style={styles.btnText}>
                              + Sub
                            </ThemedText>
                          </Pressable>
                        </View>
                      </View>

                      {/* Dynamic Fields for focused category (parent or child) */}
                      <View
                        style={[
                          styles.fieldsSection,
                          { borderTopColor: colors.divider },
                        ]}
                      >
                        <View style={styles.fieldsHeader}>
                          <ThemedText variant="overline" tone="faint">
                            {`${focusedName} Fields (${focusedFields.length})`}
                          </ThemedText>
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => setShowNewField((prev) => !prev)}
                          >
                            <ThemedText
                              variant="caption"
                              style={styles.addHeaderText}
                            >
                              {showNewField ? 'Cancel' : '+ Add field'}
                            </ThemedText>
                          </Pressable>
                        </View>

                        {focusedFields.length === 0 ? (
                          <ThemedText variant="caption" tone="faint">
                            No extra fields configured yet.
                          </ThemedText>
                        ) : (
                          <View style={styles.fieldList}>
                            {focusedFields.map((field) => {
                              const isInherited = Boolean(
                                field.inheritedFromCategoryName,
                              );
                              return (
                                <View
                                  key={field.id}
                                  style={[
                                    styles.fieldRow,
                                    {
                                      backgroundColor: colors.background,
                                      borderColor: colors.divider,
                                    },
                                  ]}
                                >
                                  <View style={styles.fieldMeta}>
                                    <ThemedText
                                      variant="subhead"
                                      style={styles.fieldLabelText}
                                    >
                                      {field.unit
                                        ? `${field.label} (${field.unit})`
                                        : field.label}
                                    </ThemedText>
                                    <ThemedText variant="caption" tone="muted">
                                      {[
                                        formatFieldTypeLabel(field.fieldType),
                                        field.options.length > 0
                                          ? field.options.join(', ')
                                          : null,
                                        isInherited
                                          ? `Inherited from ${field.inheritedFromCategoryName}`
                                          : null,
                                      ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    </ThemedText>
                                  </View>

                                  {!isInherited ? (
                                    <Pressable
                                      accessibilityRole="button"
                                      accessibilityLabel={`Delete field ${field.label}`}
                                      onPress={() => handleDeleteField(field)}
                                      hitSlop={8}
                                    >
                                      <MaterialIcons
                                        name="delete-outline"
                                        size={18}
                                        color={colors.destructive}
                                      />
                                    </Pressable>
                                  ) : null}
                                </View>
                              );
                            })}
                          </View>
                        )}

                        {showNewField ? (
                          <View
                            style={[
                              styles.newFieldBox,
                              {
                                backgroundColor: colors.background,
                                borderColor: colors.divider,
                              },
                            ]}
                          >
                            <TextInput
                              value={fieldLabel}
                              onChangeText={setFieldLabel}
                              placeholder="Field label (e.g. IBU, Roaster, Corkage)"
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

                            <View style={styles.chipWrap}>
                              {FIELD_TYPE_OPTIONS.map((opt) => {
                                const active = fieldType === opt.value;
                                return (
                                  <Pressable
                                    key={opt.value}
                                    accessibilityRole="button"
                                    onPress={() => setFieldType(opt.value)}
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
                                      style={styles.chipText}
                                    >
                                      {opt.label}
                                    </ThemedText>
                                  </Pressable>
                                );
                              })}
                            </View>

                            {fieldType === 'number' || fieldType === 'text' ? (
                              <TextInput
                                value={fieldUnit}
                                onChangeText={setFieldUnit}
                                placeholder="Unit (optional, e.g. %, EUR, ml)"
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
                            ) : null}

                            {fieldType === 'select' ? (
                              <TextInput
                                value={fieldOptionsText}
                                onChangeText={setFieldOptionsText}
                                placeholder="Choices separated by commas (e.g. Light, Medium, Dark)"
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
                            ) : null}

                            <Pressable
                              accessibilityRole="button"
                              onPress={handleAddField}
                              style={[
                                styles.saveFieldBtn,
                                { backgroundColor: colors.accent },
                              ]}
                            >
                              <ThemedText
                                variant="caption"
                                tone="accentForeground"
                                style={styles.btnText}
                              >
                                {`Save field to ${focusedName}`}
                              </ThemedText>
                            </Pressable>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })}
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
  addHeaderBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  addHeaderText: {
    fontWeight: '600',
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.base,
    gap: spacing.base,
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
  errorBanner: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
  },
  inlineCard: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 14,
  },
  flexInput: {
    flex: 1,
  },
  primaryBtn: {
    paddingHorizontal: spacing.base,
    paddingVertical: 11,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  secondaryBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  btnText: {
    fontWeight: '600',
  },
  centered: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  list: {
    gap: spacing.sm,
  },
  parentCard: {
    borderWidth: 1,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  parentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.base,
    gap: spacing.md,
  },
  parentTitleCol: {
    flex: 1,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  parentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  expandedBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: spacing.base,
    gap: spacing.base,
  },
  subSection: {
    gap: spacing.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  subChipGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  chipText: {
    fontWeight: '500',
  },
  fieldsSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.base,
    gap: spacing.sm,
  },
  fieldsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldList: {
    gap: spacing.xs + 2,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  fieldMeta: {
    flex: 1,
    gap: 2,
  },
  fieldLabelText: {
    fontWeight: '500',
  },
  newFieldBox: {
    borderWidth: 1,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
  },
  saveFieldBtn: {
    paddingVertical: 10,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
  },
});
