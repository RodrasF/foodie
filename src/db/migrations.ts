import type { SqlDriver } from './driver';

export const CURRENT_SCHEMA_VERSION = 1;

const MIGRATION_V1_SQL = `
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY NOT NULL,
  parent_category_id TEXT REFERENCES categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('place', 'item')),
  icon TEXT NOT NULL,
  is_system INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_sibling_name
  ON categories (COALESCE(parent_category_id, ''), LOWER(name));

CREATE INDEX IF NOT EXISTS idx_categories_parent
  ON categories (parent_category_id);

CREATE TABLE IF NOT EXISTS category_fields (
  id TEXT PRIMARY KEY NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  label TEXT NOT NULL,
  field_type TEXT NOT NULL CHECK (field_type IN ('text', 'number', 'rating', 'select', 'boolean')),
  unit TEXT,
  options_json TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_category_fields_cat_key
  ON category_fields (category_id, LOWER(key));

CREATE TABLE IF NOT EXISTS places (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  place_type TEXT NOT NULL CHECK (place_type IN ('restaurant', 'bar', 'cafe', 'bakery', 'store', 'online_store', 'other')),
  address TEXT,
  city TEXT,
  website_url TEXT,
  latitude REAL,
  longitude REAL,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_places_type_name
  ON places (place_type, LOWER(name));

CREATE TABLE IF NOT EXISTS order_sources (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL UNIQUE,
  is_system INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('place', 'item')),
  title TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  rating REAL NOT NULL CHECK (rating >= 0.5 AND rating <= 5.0),
  place_id TEXT REFERENCES places(id) ON DELETE SET NULL,
  parent_review_id TEXT REFERENCES reviews(id) ON DELETE SET NULL,
  order_source_id TEXT REFERENCES order_sources(id) ON DELETE SET NULL,
  notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reviews_category ON reviews (category_id);
CREATE INDEX IF NOT EXISTS idx_reviews_place ON reviews (place_id);
CREATE INDEX IF NOT EXISTS idx_reviews_parent_review ON reviews (parent_review_id);
CREATE INDEX IF NOT EXISTS idx_reviews_order_source ON reviews (order_source_id);
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON reviews (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON reviews (rating DESC);

CREATE TABLE IF NOT EXISTS review_photos (
  id TEXT PRIMARY KEY NOT NULL,
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  relative_path TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  caption TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_review_photos_review
  ON review_photos (review_id, sort_order);

CREATE TABLE IF NOT EXISTS review_field_values (
  id TEXT PRIMARY KEY NOT NULL,
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  field_id TEXT NOT NULL REFERENCES category_fields(id) ON DELETE CASCADE,
  value_text TEXT,
  value_number REAL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_review_field_values_unique
  ON review_field_values (review_id, field_id);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE VIRTUAL TABLE IF NOT EXISTS reviews_fts USING fts5(
  review_id UNINDEXED,
  title,
  category_name,
  parent_category_name,
  place_name,
  place_website,
  order_source_name,
  notes,
  extra_values
);
`;

export async function runMigrations(driver: SqlDriver): Promise<void> {
  // Connection pragmas must run outside transactions
  await driver.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const versionRow = await driver.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version',
  );
  if (!versionRow) {
    throw new Error('Could not read SQLite user_version');
  }

  const currentVersion = versionRow.user_version;
  if (currentVersion > CURRENT_SCHEMA_VERSION) {
    throw new Error(
      `Database schema version (${currentVersion}) is newer than supported version (${CURRENT_SCHEMA_VERSION})`,
    );
  }
  if (currentVersion === CURRENT_SCHEMA_VERSION) {
    return;
  }

  await driver.withTransactionAsync(async () => {
    if (currentVersion < 1) {
      await driver.execAsync(MIGRATION_V1_SQL);
    }
    await driver.execAsync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION};`);
  });
}
