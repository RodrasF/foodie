import type { SqlDriver } from '../driver';
import { generateId } from '../id';
import type { EntryType, FieldType } from '../schema';

export interface CategoryRecord {
  id: string;
  parentCategoryId: string | null;
  name: string;
  entryType: EntryType;
  icon: string;
  isSystem: boolean;
  sortOrder: number;
  createdAt: number;
}

export interface CategoryNode extends CategoryRecord {
  children: CategoryRecord[];
}

export interface CategoryFieldRecord {
  id: string;
  categoryId: string;
  key: string;
  label: string;
  fieldType: FieldType;
  unit: string | null;
  options: string[];
  sortOrder: number;
  inheritedFromCategoryName: string | null;
}

export interface CreateCategoryInput {
  name: string;
  entryType: EntryType;
  parentCategoryId?: string | null;
  icon?: string;
  sortOrder?: number;
}

export interface CreateCategoryFieldInput {
  categoryId: string;
  key: string;
  label: string;
  fieldType: FieldType;
  unit?: string | null;
  options?: string[];
  sortOrder?: number;
}

interface RawCategoryRow {
  id: string;
  parent_category_id: string | null;
  name: string;
  entry_type: EntryType;
  icon: string;
  is_system: number;
  sort_order: number;
  created_at: number;
}

interface RawFieldRow {
  id: string;
  category_id: string;
  key: string;
  label: string;
  field_type: FieldType;
  unit: string | null;
  options_json: string | null;
  sort_order: number;
}

function mapCategory(row: RawCategoryRow): CategoryRecord {
  return {
    id: row.id,
    parentCategoryId: row.parent_category_id,
    name: row.name,
    entryType: row.entry_type,
    icon: row.icon,
    isSystem: row.is_system === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

function parseOptions(optionsJson: string | null): string[] {
  if (!optionsJson) {
    return [];
  }
  try {
    const parsed = JSON.parse(optionsJson);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function mapField(
  row: RawFieldRow,
  inheritedFromCategoryName: string | null,
): CategoryFieldRecord {
  return {
    id: row.id,
    categoryId: row.category_id,
    key: row.key,
    label: row.label,
    fieldType: row.field_type,
    unit: row.unit,
    options: parseOptions(row.options_json),
    sortOrder: row.sort_order,
    inheritedFromCategoryName,
  };
}

export function createCategoryRepository(driver: SqlDriver) {
  return {
    async listAll(entryType?: EntryType): Promise<CategoryRecord[]> {
      const rows = entryType
        ? await driver.getAllAsync<RawCategoryRow>(
            `SELECT * FROM categories
             WHERE entry_type = ?
             ORDER BY sort_order ASC, LOWER(name) ASC`,
            [entryType],
          )
        : await driver.getAllAsync<RawCategoryRow>(
            `SELECT * FROM categories
             ORDER BY sort_order ASC, LOWER(name) ASC`,
          );

      return rows.map(mapCategory);
    },

    async listTree(entryType?: EntryType): Promise<CategoryNode[]> {
      const all = await this.listAll(entryType);
      const parents = all.filter((cat) => cat.parentCategoryId === null);
      const childrenByParent = new Map<string, CategoryRecord[]>();

      for (const cat of all) {
        if (cat.parentCategoryId !== null) {
          const existing = childrenByParent.get(cat.parentCategoryId) ?? [];
          existing.push(cat);
          childrenByParent.set(cat.parentCategoryId, existing);
        }
      }

      return parents.map((parent) => ({
        ...parent,
        children: childrenByParent.get(parent.id) ?? [],
      }));
    },

    async getById(id: string): Promise<CategoryRecord | null> {
      const row = await driver.getFirstAsync<RawCategoryRow>(
        'SELECT * FROM categories WHERE id = ?',
        [id],
      );
      return row ? mapCategory(row) : null;
    },

    /**
     * Returns dynamic fields for a category.
     * Sub-categories automatically inherit all parent category fields first,
     * followed by any fields specific to the sub-category.
     */
    async getEffectiveFields(categoryId: string): Promise<CategoryFieldRecord[]> {
      const category = await this.getById(categoryId);
      if (!category) {
        return [];
      }

      const result: CategoryFieldRecord[] = [];
      const seenKeys = new Set<string>();

      if (category.parentCategoryId) {
        const parent = await this.getById(category.parentCategoryId);
        if (parent) {
          const parentRows = await driver.getAllAsync<RawFieldRow>(
            `SELECT * FROM category_fields
             WHERE category_id = ?
             ORDER BY sort_order ASC, LOWER(label) ASC`,
            [parent.id],
          );
          for (const row of parentRows) {
            const mapped = mapField(row, parent.name);
            result.push(mapped);
            seenKeys.add(row.key.toLowerCase());
          }
        }
      }

      const ownRows = await driver.getAllAsync<RawFieldRow>(
        `SELECT * FROM category_fields
         WHERE category_id = ?
         ORDER BY sort_order ASC, LOWER(label) ASC`,
        [category.id],
      );

      for (const row of ownRows) {
        const lowerKey = row.key.toLowerCase();
        if (seenKeys.has(lowerKey)) {
          const existingIndex = result.findIndex(
            (field) => field.key.toLowerCase() === lowerKey,
          );
          if (existingIndex >= 0) {
            result[existingIndex] = mapField(row, null);
          }
        } else {
          result.push(mapField(row, null));
          seenKeys.add(lowerKey);
        }
      }

      return result;
    },

    async create(input: CreateCategoryInput): Promise<CategoryRecord> {
      const name = input.name.trim();
      if (!name) {
        throw new Error('Category name is required');
      }

      const parentId = input.parentCategoryId ?? null;
      if (parentId) {
        const parent = await this.getById(parentId);
        if (!parent) {
          throw new Error('Parent category not found');
        }
        if (parent.parentCategoryId !== null) {
          throw new Error('Categories support a maximum of two levels');
        }
        if (parent.entryType !== input.entryType) {
          throw new Error('Sub-category entry type must match parent category');
        }
      }

      const id = generateId();
      const now = Date.now();
      const icon = input.icon?.trim() || (input.entryType === 'place' ? 'storefront' : 'restaurant');
      const sortOrder = input.sortOrder ?? 500;

      await driver.runAsync(
        `INSERT INTO categories
          (id, parent_category_id, name, entry_type, icon, is_system, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
        [id, parentId, name, input.entryType, icon, sortOrder, now],
      );

      return {
        id,
        parentCategoryId: parentId,
        name,
        entryType: input.entryType,
        icon,
        isSystem: false,
        sortOrder,
        createdAt: now,
      };
    },

    async delete(id: string): Promise<void> {
      const existing = await this.getById(id);
      if (!existing) {
        return;
      }
      if (existing.isSystem) {
        throw new Error('System categories cannot be deleted');
      }
      await driver.runAsync('DELETE FROM categories WHERE id = ?', [id]);
    },

    async createField(
      input: CreateCategoryFieldInput,
    ): Promise<CategoryFieldRecord> {
      const key = input.key.trim().toLowerCase().replace(/\s+/g, '_');
      const label = input.label.trim();
      if (!key || !label) {
        throw new Error('Field key and label are required');
      }

      const id = generateId();
      const sortOrder = input.sortOrder ?? 500;
      const options = input.options ?? [];

      await driver.runAsync(
        `INSERT INTO category_fields
          (id, category_id, key, label, field_type, unit, options_json, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.categoryId,
          key,
          label,
          input.fieldType,
          input.unit ?? null,
          options.length > 0 ? JSON.stringify(options) : null,
          sortOrder,
        ],
      );

      return {
        id,
        categoryId: input.categoryId,
        key,
        label,
        fieldType: input.fieldType,
        unit: input.unit ?? null,
        options,
        sortOrder,
        inheritedFromCategoryName: null,
      };
    },

    async deleteField(fieldId: string): Promise<void> {
      await driver.runAsync('DELETE FROM category_fields WHERE id = ?', [
        fieldId,
      ]);
    },
  };
}

export type CategoryRepository = ReturnType<typeof createCategoryRepository>;
