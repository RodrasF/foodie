import {
  integer,
  real,
  sqliteTable,
  text,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';

export type EntryType = 'place' | 'item';

export type PlaceType =
  | 'restaurant'
  | 'bar'
  | 'cafe'
  | 'bakery'
  | 'store'
  | 'online_store'
  | 'other';

export type FieldType = 'text' | 'number' | 'rating' | 'select' | 'boolean';

export type ReviewSortBy =
  | 'created_desc'
  | 'updated_desc'
  | 'rating_desc'
  | 'title_asc';

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  parentCategoryId: text('parent_category_id').references(
    (): AnySQLiteColumn => categories.id,
    { onDelete: 'cascade' },
  ),
  name: text('name').notNull(),
  entryType: text('entry_type').$type<EntryType>().notNull(),
  icon: text('icon').notNull(),
  isSystem: integer('is_system').notNull().default(0),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at').notNull(),
});

export const categoryFields = sqliteTable('category_fields', {
  id: text('id').primaryKey(),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  label: text('label').notNull(),
  fieldType: text('field_type').$type<FieldType>().notNull(),
  unit: text('unit'),
  optionsJson: text('options_json'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const places = sqliteTable('places', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  placeType: text('place_type').$type<PlaceType>().notNull(),
  address: text('address'),
  city: text('city'),
  websiteUrl: text('website_url'),
  latitude: real('latitude'),
  longitude: real('longitude'),
  notes: text('notes'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const orderSources = sqliteTable('order_sources', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  isSystem: integer('is_system').notNull().default(0),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const reviews = sqliteTable('reviews', {
  id: text('id').primaryKey(),
  entryType: text('entry_type').$type<EntryType>().notNull(),
  title: text('title').notNull(),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  rating: real('rating').notNull(),
  placeId: text('place_id').references(() => places.id, {
    onDelete: 'set null',
  }),
  parentReviewId: text('parent_review_id').references(
    (): AnySQLiteColumn => reviews.id,
    { onDelete: 'set null' },
  ),
  orderSourceId: text('order_source_id').references(() => orderSources.id, {
    onDelete: 'set null',
  }),
  notes: text('notes'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const reviewPhotos = sqliteTable('review_photos', {
  id: text('id').primaryKey(),
  reviewId: text('review_id')
    .notNull()
    .references(() => reviews.id, { onDelete: 'cascade' }),
  relativePath: text('relative_path').notNull(),
  width: integer('width'),
  height: integer('height'),
  caption: text('caption'),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at').notNull(),
});

export const reviewFieldValues = sqliteTable('review_field_values', {
  id: text('id').primaryKey(),
  reviewId: text('review_id')
    .notNull()
    .references(() => reviews.id, { onDelete: 'cascade' }),
  fieldId: text('field_id')
    .notNull()
    .references(() => categoryFields.id, { onDelete: 'cascade' }),
  valueText: text('value_text'),
  valueNumber: real('value_number'),
});

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export type CategoryRow = typeof categories.$inferSelect;
export type CategoryFieldRow = typeof categoryFields.$inferSelect;
export type PlaceRow = typeof places.$inferSelect;
export type OrderSourceRow = typeof orderSources.$inferSelect;
export type ReviewRow = typeof reviews.$inferSelect;
export type ReviewPhotoRow = typeof reviewPhotos.$inferSelect;
export type ReviewFieldValueRow = typeof reviewFieldValues.$inferSelect;
export type AppSettingRow = typeof appSettings.$inferSelect;
