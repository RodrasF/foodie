import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

import type { SqlDriver } from './driver';
import { rebuildAllFts } from './fts';
import { CURRENT_SCHEMA_VERSION } from './migrations';
import type { EntryType, FieldType, PlaceType } from './schema';

export const BACKUP_FORMAT_VERSION = 1;
export const BACKUP_MANIFEST_FILENAME = 'backup.json';

const VALID_ENTRY_TYPES = new Set<EntryType>(['place', 'item']);
const VALID_FIELD_TYPES = new Set<FieldType>([
  'text',
  'number',
  'rating',
  'select',
  'boolean',
]);
const VALID_PLACE_TYPES = new Set<PlaceType>([
  'restaurant',
  'bar',
  'cafe',
  'bakery',
  'store',
  'online_store',
  'other',
]);

export type BackupRestoreMode = 'merge' | 'replace';

export interface PhotoBinaryStore {
  readPhotoBytes(relativePath: string): Promise<Uint8Array | null>;
  writePhotoBytes(relativePath: string, bytes: Uint8Array): Promise<void>;
  deletePhoto?(relativePath: string): Promise<void>;
}

export interface BackupCategoryRow {
  id: string;
  parent_category_id: string | null;
  name: string;
  entry_type: EntryType;
  icon: string;
  is_system: number;
  sort_order: number;
  created_at: number;
}

export interface BackupCategoryFieldRow {
  id: string;
  category_id: string;
  key: string;
  label: string;
  field_type: FieldType;
  unit: string | null;
  options_json: string | null;
  sort_order: number;
}

export interface BackupPlaceRow {
  id: string;
  name: string;
  place_type: PlaceType;
  address: string | null;
  city: string | null;
  website_url: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  created_at: number;
  updated_at: number;
}

export interface BackupOrderSourceRow {
  id: string;
  name: string;
  is_system: number;
  sort_order: number;
}

export interface BackupReviewRow {
  id: string;
  entry_type: EntryType;
  title: string;
  category_id: string;
  rating: number;
  place_id: string | null;
  parent_review_id: string | null;
  order_source_id: string | null;
  notes: string | null;
  created_at: number;
  updated_at: number;
}

export interface BackupReviewPhotoRow {
  id: string;
  review_id: string;
  relative_path: string;
  width: number | null;
  height: number | null;
  caption: string | null;
  sort_order: number;
  created_at: number;
}

export interface BackupReviewFieldValueRow {
  id: string;
  review_id: string;
  field_id: string;
  value_text: string | null;
  value_number: number | null;
}

export interface BackupAppSettingRow {
  key: string;
  value: string;
  updated_at: number;
}

export interface FoodieBackupPayload {
  formatVersion: number;
  schemaVersion: number;
  exportedAt: string;
  tables: {
    categories: BackupCategoryRow[];
    categoryFields: BackupCategoryFieldRow[];
    places: BackupPlaceRow[];
    orderSources: BackupOrderSourceRow[];
    reviews: BackupReviewRow[];
    reviewPhotos: BackupReviewPhotoRow[];
    reviewFieldValues: BackupReviewFieldValueRow[];
    appSettings: BackupAppSettingRow[];
  };
}

export interface BackupArchiveStats {
  exportedAt: string;
  reviewCount: number;
  placeCount: number;
  categoryCount: number;
  orderSourceCount: number;
  photoCount: number;
}

export interface CreatedBackupArchive {
  fileName: string;
  zipBytes: Uint8Array;
  stats: BackupArchiveStats;
}

export interface RestoreBackupResult {
  mode: BackupRestoreMode;
  stats: BackupArchiveStats;
  restoredPhotos: number;
}

/**
 * Validates that a photo relative path stays strictly within `photos/<filename>`
 * to prevent zip-slip path traversal when restoring untrusted archives.
 */
export function normalizeSafePhotoPath(rawPath: string): string {
  const normalized = rawPath.replace(/\\/g, '/').trim();
  if (!/^photos\/[A-Za-z0-9._-]+$/.test(normalized)) {
    throw new Error(`Invalid photo path in backup archive: "${rawPath}"`);
  }
  if (normalized.includes('..')) {
    throw new Error(`Unsafe photo path in backup archive: "${rawPath}"`);
  }
  return normalized;
}

export function buildBackupFileName(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `foodie-backup-${year}-${month}-${day}.zip`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertString(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw new Error(`Backup validation failed: "${field}" must be a string`);
  }
  return value;
}

function assertNullableString(value: unknown, field: string): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'string') {
    throw new Error(
      `Backup validation failed: "${field}" must be a string or null`,
    );
  }
  return value;
}

function assertNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Backup validation failed: "${field}" must be a number`);
  }
  return value;
}

function assertNullableNumber(value: unknown, field: string): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(
      `Backup validation failed: "${field}" must be a number or null`,
    );
  }
  return value;
}

export function validateBackupPayload(raw: unknown): FoodieBackupPayload {
  if (!isRecord(raw)) {
    throw new Error('Backup manifest is not a valid JSON object');
  }

  const formatVersion = assertNumber(raw.formatVersion, 'formatVersion');
  if (formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new Error(
      `Unsupported backup format version (${formatVersion}). Expected version ${BACKUP_FORMAT_VERSION}.`,
    );
  }

  const schemaVersion = assertNumber(raw.schemaVersion, 'schemaVersion');
  if (schemaVersion < 1 || schemaVersion > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `Backup schema version (${schemaVersion}) is not compatible with this app version (${CURRENT_SCHEMA_VERSION}).`,
    );
  }

  const exportedAt = assertString(raw.exportedAt, 'exportedAt');
  if (!isRecord(raw.tables)) {
    throw new Error('Backup manifest is missing the "tables" section');
  }

  const tablesRaw = raw.tables;
  const requiredTables = [
    'categories',
    'categoryFields',
    'places',
    'orderSources',
    'reviews',
    'reviewPhotos',
    'reviewFieldValues',
    'appSettings',
  ] as const;

  for (const key of requiredTables) {
    if (!Array.isArray(tablesRaw[key])) {
      throw new Error(`Backup manifest is missing table array "${key}"`);
    }
  }

  const categories: BackupCategoryRow[] = (tablesRaw.categories as unknown[]).map(
    (item, idx) => {
      if (!isRecord(item)) {
        throw new Error(`Invalid category row at index ${idx}`);
      }
      const entryType = assertString(
        item.entry_type,
        `categories[${idx}].entry_type`,
      ) as EntryType;
      if (!VALID_ENTRY_TYPES.has(entryType)) {
        throw new Error(`Invalid category entry_type "${entryType}"`);
      }
      return {
        id: assertString(item.id, `categories[${idx}].id`),
        parent_category_id: assertNullableString(
          item.parent_category_id,
          `categories[${idx}].parent_category_id`,
        ),
        name: assertString(item.name, `categories[${idx}].name`),
        entry_type: entryType,
        icon: assertString(item.icon, `categories[${idx}].icon`),
        is_system: assertNumber(item.is_system, `categories[${idx}].is_system`),
        sort_order: assertNumber(
          item.sort_order,
          `categories[${idx}].sort_order`,
        ),
        created_at: assertNumber(
          item.created_at,
          `categories[${idx}].created_at`,
        ),
      };
    },
  );

  const categoryFields: BackupCategoryFieldRow[] = (
    tablesRaw.categoryFields as unknown[]
  ).map((item, idx) => {
    if (!isRecord(item)) {
      throw new Error(`Invalid category_fields row at index ${idx}`);
    }
    const fieldType = assertString(
      item.field_type,
      `categoryFields[${idx}].field_type`,
    ) as FieldType;
    if (!VALID_FIELD_TYPES.has(fieldType)) {
      throw new Error(`Invalid field_type "${fieldType}"`);
    }
    return {
      id: assertString(item.id, `categoryFields[${idx}].id`),
      category_id: assertString(
        item.category_id,
        `categoryFields[${idx}].category_id`,
      ),
      key: assertString(item.key, `categoryFields[${idx}].key`),
      label: assertString(item.label, `categoryFields[${idx}].label`),
      field_type: fieldType,
      unit: assertNullableString(item.unit, `categoryFields[${idx}].unit`),
      options_json: assertNullableString(
        item.options_json,
        `categoryFields[${idx}].options_json`,
      ),
      sort_order: assertNumber(
        item.sort_order,
        `categoryFields[${idx}].sort_order`,
      ),
    };
  });

  const places: BackupPlaceRow[] = (tablesRaw.places as unknown[]).map(
    (item, idx) => {
      if (!isRecord(item)) {
        throw new Error(`Invalid places row at index ${idx}`);
      }
      const placeType = assertString(
        item.place_type,
        `places[${idx}].place_type`,
      ) as PlaceType;
      if (!VALID_PLACE_TYPES.has(placeType)) {
        throw new Error(`Invalid place_type "${placeType}"`);
      }
      return {
        id: assertString(item.id, `places[${idx}].id`),
        name: assertString(item.name, `places[${idx}].name`),
        place_type: placeType,
        address: assertNullableString(item.address, `places[${idx}].address`),
        city: assertNullableString(item.city, `places[${idx}].city`),
        website_url: assertNullableString(
          item.website_url,
          `places[${idx}].website_url`,
        ),
        latitude: assertNullableNumber(
          item.latitude,
          `places[${idx}].latitude`,
        ),
        longitude: assertNullableNumber(
          item.longitude,
          `places[${idx}].longitude`,
        ),
        notes: assertNullableString(item.notes, `places[${idx}].notes`),
        created_at: assertNumber(item.created_at, `places[${idx}].created_at`),
        updated_at: assertNumber(item.updated_at, `places[${idx}].updated_at`),
      };
    },
  );

  const orderSources: BackupOrderSourceRow[] = (
    tablesRaw.orderSources as unknown[]
  ).map((item, idx) => {
    if (!isRecord(item)) {
      throw new Error(`Invalid order_sources row at index ${idx}`);
    }
    return {
      id: assertString(item.id, `orderSources[${idx}].id`),
      name: assertString(item.name, `orderSources[${idx}].name`),
      is_system: assertNumber(item.is_system, `orderSources[${idx}].is_system`),
      sort_order: assertNumber(
        item.sort_order,
        `orderSources[${idx}].sort_order`,
      ),
    };
  });

  const reviews: BackupReviewRow[] = (tablesRaw.reviews as unknown[]).map(
    (item, idx) => {
      if (!isRecord(item)) {
        throw new Error(`Invalid reviews row at index ${idx}`);
      }
      const entryType = assertString(
        item.entry_type,
        `reviews[${idx}].entry_type`,
      ) as EntryType;
      if (!VALID_ENTRY_TYPES.has(entryType)) {
        throw new Error(`Invalid review entry_type "${entryType}"`);
      }
      const rating = assertNumber(item.rating, `reviews[${idx}].rating`);
      if (rating < 0.5 || rating > 5.0) {
        throw new Error(`Review rating out of range (${rating})`);
      }
      return {
        id: assertString(item.id, `reviews[${idx}].id`),
        entry_type: entryType,
        title: assertString(item.title, `reviews[${idx}].title`),
        category_id: assertString(
          item.category_id,
          `reviews[${idx}].category_id`,
        ),
        rating,
        place_id: assertNullableString(
          item.place_id,
          `reviews[${idx}].place_id`,
        ),
        parent_review_id: assertNullableString(
          item.parent_review_id,
          `reviews[${idx}].parent_review_id`,
        ),
        order_source_id: assertNullableString(
          item.order_source_id,
          `reviews[${idx}].order_source_id`,
        ),
        notes: assertNullableString(item.notes, `reviews[${idx}].notes`),
        created_at: assertNumber(item.created_at, `reviews[${idx}].created_at`),
        updated_at: assertNumber(item.updated_at, `reviews[${idx}].updated_at`),
      };
    },
  );

  const reviewPhotos: BackupReviewPhotoRow[] = (
    tablesRaw.reviewPhotos as unknown[]
  ).map((item, idx) => {
    if (!isRecord(item)) {
      throw new Error(`Invalid review_photos row at index ${idx}`);
    }
    const safePath = normalizeSafePhotoPath(
      assertString(item.relative_path, `reviewPhotos[${idx}].relative_path`),
    );
    return {
      id: assertString(item.id, `reviewPhotos[${idx}].id`),
      review_id: assertString(item.review_id, `reviewPhotos[${idx}].review_id`),
      relative_path: safePath,
      width: assertNullableNumber(item.width, `reviewPhotos[${idx}].width`),
      height: assertNullableNumber(item.height, `reviewPhotos[${idx}].height`),
      caption: assertNullableString(
        item.caption,
        `reviewPhotos[${idx}].caption`,
      ),
      sort_order: assertNumber(
        item.sort_order,
        `reviewPhotos[${idx}].sort_order`,
      ),
      created_at: assertNumber(
        item.created_at,
        `reviewPhotos[${idx}].created_at`,
      ),
    };
  });

  const reviewFieldValues: BackupReviewFieldValueRow[] = (
    tablesRaw.reviewFieldValues as unknown[]
  ).map((item, idx) => {
    if (!isRecord(item)) {
      throw new Error(`Invalid review_field_values row at index ${idx}`);
    }
    return {
      id: assertString(item.id, `reviewFieldValues[${idx}].id`),
      review_id: assertString(
        item.review_id,
        `reviewFieldValues[${idx}].review_id`,
      ),
      field_id: assertString(
        item.field_id,
        `reviewFieldValues[${idx}].field_id`,
      ),
      value_text: assertNullableString(
        item.value_text,
        `reviewFieldValues[${idx}].value_text`,
      ),
      value_number: assertNullableNumber(
        item.value_number,
        `reviewFieldValues[${idx}].value_number`,
      ),
    };
  });

  const appSettings: BackupAppSettingRow[] = (
    tablesRaw.appSettings as unknown[]
  ).map((item, idx) => {
    if (!isRecord(item)) {
      throw new Error(`Invalid app_settings row at index ${idx}`);
    }
    return {
      key: assertString(item.key, `appSettings[${idx}].key`),
      value: assertString(item.value, `appSettings[${idx}].value`),
      updated_at: assertNumber(
        item.updated_at,
        `appSettings[${idx}].updated_at`,
      ),
    };
  });

  return {
    formatVersion,
    schemaVersion,
    exportedAt,
    tables: {
      categories,
      categoryFields,
      places,
      orderSources,
      reviews,
      reviewPhotos,
      reviewFieldValues,
      appSettings,
    },
  };
}

function summarizePayload(
  payload: FoodieBackupPayload,
  photoCount: number,
): BackupArchiveStats {
  return {
    exportedAt: payload.exportedAt,
    reviewCount: payload.tables.reviews.length,
    placeCount: payload.tables.places.length,
    categoryCount: payload.tables.categories.length,
    orderSourceCount: payload.tables.orderSources.length,
    photoCount,
  };
}

export async function exportBackupPayload(
  driver: SqlDriver,
  now: Date = new Date(),
): Promise<FoodieBackupPayload> {
  const [
    categories,
    categoryFields,
    places,
    orderSources,
    reviews,
    reviewPhotos,
    reviewFieldValues,
    appSettings,
  ] = await Promise.all([
    driver.getAllAsync<BackupCategoryRow>(
      'SELECT * FROM categories ORDER BY parent_category_id IS NOT NULL ASC, sort_order ASC, id ASC',
    ),
    driver.getAllAsync<BackupCategoryFieldRow>(
      'SELECT * FROM category_fields ORDER BY category_id ASC, sort_order ASC, id ASC',
    ),
    driver.getAllAsync<BackupPlaceRow>('SELECT * FROM places ORDER BY id ASC'),
    driver.getAllAsync<BackupOrderSourceRow>(
      'SELECT * FROM order_sources ORDER BY sort_order ASC, id ASC',
    ),
    driver.getAllAsync<BackupReviewRow>(
      'SELECT * FROM reviews ORDER BY parent_review_id IS NOT NULL ASC, created_at ASC, id ASC',
    ),
    driver.getAllAsync<BackupReviewPhotoRow>(
      'SELECT * FROM review_photos ORDER BY review_id ASC, sort_order ASC, id ASC',
    ),
    driver.getAllAsync<BackupReviewFieldValueRow>(
      'SELECT * FROM review_field_values ORDER BY review_id ASC, id ASC',
    ),
    driver.getAllAsync<BackupAppSettingRow>(
      'SELECT * FROM app_settings ORDER BY key ASC',
    ),
  ]);

  return {
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    tables: {
      categories,
      categoryFields,
      places,
      orderSources,
      reviews,
      reviewPhotos,
      reviewFieldValues,
      appSettings,
    },
  };
}

/**
 * Packages all SQLite tables as `backup.json` alongside every referenced local photo
 * into a single portable `.zip` archive.
 */
export async function createBackupArchive(
  driver: SqlDriver,
  photoStore: PhotoBinaryStore,
  now: Date = new Date(),
): Promise<CreatedBackupArchive> {
  const payload = await exportBackupPayload(driver, now);
  const files: Record<string, Uint8Array> = {
    [BACKUP_MANIFEST_FILENAME]: strToU8(JSON.stringify(payload, null, 2)),
  };

  let packedPhotos = 0;
  const seenPaths = new Set<string>();

  for (const photo of payload.tables.reviewPhotos) {
    let safePath: string;
    try {
      safePath = normalizeSafePhotoPath(photo.relative_path);
    } catch {
      continue;
    }
    if (seenPaths.has(safePath)) {
      continue;
    }
    seenPaths.add(safePath);

    const bytes = await photoStore.readPhotoBytes(safePath);
    if (bytes && bytes.byteLength > 0) {
      files[safePath] = bytes;
      packedPhotos += 1;
    }
  }

  // Store JPEGs at level 0 (already compressed) while compressing backup.json
  const zipInput: Record<string, Uint8Array | [Uint8Array, { level: 0 | 6 }]> =
    {};
  for (const [entryPath, data] of Object.entries(files)) {
    if (entryPath === BACKUP_MANIFEST_FILENAME) {
      zipInput[entryPath] = [data, { level: 6 }];
    } else {
      zipInput[entryPath] = [data, { level: 0 }];
    }
  }

  const zipBytes = zipSync(zipInput);

  return {
    fileName: buildBackupFileName(now),
    zipBytes,
    stats: summarizePayload(payload, packedPhotos),
  };
}

function parseZipArchive(zipBytes: Uint8Array): {
  payload: FoodieBackupPayload;
  photoEntries: Map<string, Uint8Array>;
} {
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(zipBytes);
  } catch {
    throw new Error('The selected file is not a valid .zip archive.');
  }

  const manifestBytes = entries[BACKUP_MANIFEST_FILENAME];
  if (!manifestBytes) {
    throw new Error(
      `Backup archive is missing "${BACKUP_MANIFEST_FILENAME}".`,
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(strFromU8(manifestBytes));
  } catch {
    throw new Error('Backup manifest contains invalid JSON.');
  }

  const payload = validateBackupPayload(parsedJson);
  const photoEntries = new Map<string, Uint8Array>();

  for (const [entryPath, bytes] of Object.entries(entries)) {
    if (entryPath === BACKUP_MANIFEST_FILENAME || entryPath.endsWith('/')) {
      continue;
    }
    const safePath = normalizeSafePhotoPath(entryPath);
    photoEntries.set(safePath, bytes);
  }

  return { payload, photoEntries };
}

/**
 * Validates a `.zip` archive and returns summary counts without modifying local data.
 */
export function inspectBackupArchive(zipBytes: Uint8Array): BackupArchiveStats {
  const { payload, photoEntries } = parseZipArchive(zipBytes);
  return summarizePayload(payload, photoEntries.size);
}

/**
 * Restores a validated `.zip` archive into SQLite (atomically) and local photo storage.
 * - `merge`: preserves existing records, upserting incoming records by ID (and mapping
 *   matching sibling category/field/source names cleanly).
 * - `replace`: clears all local tables and replaces them with the archive contents,
 *   then cleans up orphaned local photos.
 */
export async function restoreBackupArchive(
  driver: SqlDriver,
  zipBytes: Uint8Array,
  mode: BackupRestoreMode,
  photoStore: PhotoBinaryStore,
): Promise<RestoreBackupResult> {
  const { payload, photoEntries } = parseZipArchive(zipBytes);

  // Track existing local photos before replace so we can remove orphans after commit
  const existingPhotosBefore =
    mode === 'replace'
      ? (
          await driver.getAllAsync<{ relative_path: string }>(
            'SELECT relative_path FROM review_photos',
          )
        ).map((row) => row.relative_path)
      : [];

  // Write photo files before DB commit, tracking newly created ones for rollback cleanup
  const writtenNewPhotos: string[] = [];
  let restoredPhotos = 0;

  try {
    for (const [relativePath, bytes] of photoEntries.entries()) {
      const existingBytes = await photoStore.readPhotoBytes(relativePath);
      await photoStore.writePhotoBytes(relativePath, bytes);
      if (existingBytes === null) {
        writtenNewPhotos.push(relativePath);
      }
      restoredPhotos += 1;
    }

    await driver.withTransactionAsync(async () => {
      const categoryIdMap = new Map<string, string>();
      const fieldIdMap = new Map<string, string>();
      const orderSourceIdMap = new Map<string, string>();

      if (mode === 'replace') {
        await driver.runAsync('DELETE FROM reviews_fts');
        await driver.runAsync('DELETE FROM review_field_values');
        await driver.runAsync('DELETE FROM review_photos');
        await driver.runAsync('UPDATE reviews SET parent_review_id = NULL');
        await driver.runAsync('DELETE FROM reviews');
        await driver.runAsync('DELETE FROM category_fields');
        await driver.runAsync('UPDATE categories SET parent_category_id = NULL');
        await driver.runAsync('DELETE FROM categories');
        await driver.runAsync('DELETE FROM places');
        await driver.runAsync('DELETE FROM order_sources');
        await driver.runAsync('DELETE FROM app_settings');
      }

      // 1. Categories: parents first, then sub-categories
      const orderedCategories = [
        ...payload.tables.categories.filter(
          (cat) => cat.parent_category_id === null,
        ),
        ...payload.tables.categories.filter(
          (cat) => cat.parent_category_id !== null,
        ),
      ];

      for (const cat of orderedCategories) {
        const mappedParentId = cat.parent_category_id
          ? (categoryIdMap.get(cat.parent_category_id) ??
            cat.parent_category_id)
          : null;

        if (mode === 'merge') {
          const byId = await driver.getFirstAsync<{ id: string }>(
            'SELECT id FROM categories WHERE id = ?',
            [cat.id],
          );
          if (!byId) {
            const byName = await driver.getFirstAsync<{ id: string }>(
              `SELECT id FROM categories
               WHERE COALESCE(parent_category_id, '') = COALESCE(?, '')
                 AND LOWER(name) = LOWER(?)`,
              [mappedParentId, cat.name],
            );
            if (byName) {
              categoryIdMap.set(cat.id, byName.id);
              continue;
            }
          }
        }

        await driver.runAsync(
          `INSERT INTO categories
            (id, parent_category_id, name, entry_type, icon, is_system, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             parent_category_id = excluded.parent_category_id,
             name = excluded.name,
             entry_type = excluded.entry_type,
             icon = excluded.icon,
             is_system = excluded.is_system,
             sort_order = excluded.sort_order`,
          [
            cat.id,
            mappedParentId,
            cat.name,
            cat.entry_type,
            cat.icon,
            cat.is_system,
            cat.sort_order,
            cat.created_at,
          ],
        );
        categoryIdMap.set(cat.id, cat.id);
      }

      // 2. Category fields
      for (const field of payload.tables.categoryFields) {
        const mappedCategoryId =
          categoryIdMap.get(field.category_id) ?? field.category_id;

        if (mode === 'merge') {
          const byId = await driver.getFirstAsync<{ id: string }>(
            'SELECT id FROM category_fields WHERE id = ?',
            [field.id],
          );
          if (!byId) {
            const byKey = await driver.getFirstAsync<{ id: string }>(
              `SELECT id FROM category_fields
               WHERE category_id = ? AND LOWER(key) = LOWER(?)`,
              [mappedCategoryId, field.key],
            );
            if (byKey) {
              fieldIdMap.set(field.id, byKey.id);
              continue;
            }
          }
        }

        await driver.runAsync(
          `INSERT INTO category_fields
            (id, category_id, key, label, field_type, unit, options_json, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             category_id = excluded.category_id,
             key = excluded.key,
             label = excluded.label,
             field_type = excluded.field_type,
             unit = excluded.unit,
             options_json = excluded.options_json,
             sort_order = excluded.sort_order`,
          [
            field.id,
            mappedCategoryId,
            field.key,
            field.label,
            field.field_type,
            field.unit,
            field.options_json,
            field.sort_order,
          ],
        );
        fieldIdMap.set(field.id, field.id);
      }

      // 3. Places
      for (const place of payload.tables.places) {
        await driver.runAsync(
          `INSERT INTO places
            (id, name, place_type, address, city, website_url, latitude, longitude, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             place_type = excluded.place_type,
             address = excluded.address,
             city = excluded.city,
             website_url = excluded.website_url,
             latitude = excluded.latitude,
             longitude = excluded.longitude,
             notes = excluded.notes,
             updated_at = excluded.updated_at`,
          [
            place.id,
            place.name,
            place.place_type,
            place.address,
            place.city,
            place.website_url,
            place.latitude,
            place.longitude,
            place.notes,
            place.created_at,
            place.updated_at,
          ],
        );
      }

      // 4. Order sources
      for (const src of payload.tables.orderSources) {
        if (mode === 'merge') {
          const byId = await driver.getFirstAsync<{ id: string }>(
            'SELECT id FROM order_sources WHERE id = ?',
            [src.id],
          );
          if (!byId) {
            const byName = await driver.getFirstAsync<{ id: string }>(
              'SELECT id FROM order_sources WHERE LOWER(name) = LOWER(?)',
              [src.name],
            );
            if (byName) {
              orderSourceIdMap.set(src.id, byName.id);
              continue;
            }
          }
        }

        await driver.runAsync(
          `INSERT INTO order_sources (id, name, is_system, sort_order)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             is_system = excluded.is_system,
             sort_order = excluded.sort_order`,
          [src.id, src.name, src.is_system, src.sort_order],
        );
        orderSourceIdMap.set(src.id, src.id);
      }

      // 5. Reviews: insert first with parent_review_id = NULL, then link parent_review_id
      for (const review of payload.tables.reviews) {
        const mappedCategoryId =
          categoryIdMap.get(review.category_id) ?? review.category_id;
        const mappedOrderSourceId = review.order_source_id
          ? (orderSourceIdMap.get(review.order_source_id) ??
            review.order_source_id)
          : null;

        await driver.runAsync(
          `INSERT INTO reviews
            (id, entry_type, title, category_id, rating, place_id, parent_review_id, order_source_id, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             entry_type = excluded.entry_type,
             title = excluded.title,
             category_id = excluded.category_id,
             rating = excluded.rating,
             place_id = excluded.place_id,
             order_source_id = excluded.order_source_id,
             notes = excluded.notes,
             updated_at = excluded.updated_at`,
          [
            review.id,
            review.entry_type,
            review.title,
            mappedCategoryId,
            review.rating,
            review.place_id,
            mappedOrderSourceId,
            review.notes,
            review.created_at,
            review.updated_at,
          ],
        );
      }

      for (const review of payload.tables.reviews) {
        if (review.parent_review_id) {
          await driver.runAsync(
            'UPDATE reviews SET parent_review_id = ? WHERE id = ?',
            [review.parent_review_id, review.id],
          );
        }
      }

      // 6. Review photos
      for (const photo of payload.tables.reviewPhotos) {
        await driver.runAsync(
          `INSERT INTO review_photos
            (id, review_id, relative_path, width, height, caption, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             review_id = excluded.review_id,
             relative_path = excluded.relative_path,
             width = excluded.width,
             height = excluded.height,
             caption = excluded.caption,
             sort_order = excluded.sort_order`,
          [
            photo.id,
            photo.review_id,
            photo.relative_path,
            photo.width,
            photo.height,
            photo.caption,
            photo.sort_order,
            photo.created_at,
          ],
        );
      }

      // 7. Review field values
      for (const fv of payload.tables.reviewFieldValues) {
        const mappedFieldId = fieldIdMap.get(fv.field_id) ?? fv.field_id;
        await driver.runAsync(
          `INSERT INTO review_field_values
            (id, review_id, field_id, value_text, value_number)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(review_id, field_id) DO UPDATE SET
             value_text = excluded.value_text,
             value_number = excluded.value_number`,
          [fv.id, fv.review_id, mappedFieldId, fv.value_text, fv.value_number],
        );
      }

      // 8. App settings
      for (const setting of payload.tables.appSettings) {
        await driver.runAsync(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET
             value = excluded.value,
             updated_at = excluded.updated_at`,
          [setting.key, setting.value, setting.updated_at],
        );
      }

      // 9. Rebuild FTS5 search index atomically
      await rebuildAllFts(driver);
    });
  } catch (err) {
    // Clean up newly written photos if SQLite restore failed
    if (photoStore.deletePhoto) {
      for (const path of writtenNewPhotos) {
        try {
          await photoStore.deletePhoto(path);
        } catch {
          // Ignore cleanup errors
        }
      }
    }
    throw err;
  }

  // After a successful Replace All commit, remove orphaned local photo files
  if (mode === 'replace' && photoStore.deletePhoto) {
    const activePaths = new Set(
      payload.tables.reviewPhotos.map((p) => p.relative_path),
    );
    for (const oldPath of existingPhotosBefore) {
      if (!activePaths.has(oldPath)) {
        try {
          await photoStore.deletePhoto(oldPath);
        } catch {
          // Non-fatal orphan cleanup
        }
      }
    }
  }

  return {
    mode,
    stats: summarizePayload(payload, photoEntries.size),
    restoredPhotos,
  };
}
