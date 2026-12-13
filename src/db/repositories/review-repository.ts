import type { SqlBindValue, SqlDriver } from '../driver';
import { buildFtsMatchQuery, deleteReviewFts, syncReviewFts } from '../fts';
import { generateId } from '../id';
import type { EntryType, FieldType, PlaceType, ReviewSortBy } from '../schema';

export interface ReviewPhotoInput {
  relativePath: string;
  width?: number | null;
  height?: number | null;
  caption?: string | null;
  sortOrder?: number;
}

export interface ReviewPhotoRecord {
  id: string;
  reviewId: string;
  relativePath: string;
  width: number | null;
  height: number | null;
  caption: string | null;
  sortOrder: number;
  createdAt: number;
}

export interface ReviewFieldValueInput {
  fieldId: string;
  valueText?: string | null;
  valueNumber?: number | null;
}

export interface ReviewFieldValueDetail {
  id: string;
  fieldId: string;
  key: string;
  label: string;
  fieldType: FieldType;
  unit: string | null;
  valueText: string | null;
  valueNumber: number | null;
}

export interface CreateReviewInput {
  entryType: EntryType;
  title: string;
  categoryId: string;
  rating: number;
  placeId?: string | null;
  parentReviewId?: string | null;
  orderSourceId?: string | null;
  notes?: string | null;
  photos?: ReviewPhotoInput[];
  fieldValues?: ReviewFieldValueInput[];
  createdAt?: number;
}

export interface UpdateReviewInput {
  title?: string;
  categoryId?: string;
  rating?: number;
  placeId?: string | null;
  parentReviewId?: string | null;
  orderSourceId?: string | null;
  notes?: string | null;
  photos?: ReviewPhotoInput[];
  fieldValues?: ReviewFieldValueInput[];
}

export interface ReviewListQuery {
  search?: string;
  entryType?: EntryType;
  /** Matches the specified category AND any of its child sub-categories. */
  categoryId?: string;
  orderSourceId?: string;
  /** Optional nested filter when filtering by a specific online store place. */
  onlineStorePlaceId?: string;
  placeId?: string;
  minRating?: number;
  sortBy?: ReviewSortBy;
}

export interface ReviewListItem {
  id: string;
  entryType: EntryType;
  title: string;
  rating: number;
  notes: string | null;
  categoryId: string;
  categoryName: string;
  parentCategoryId: string | null;
  parentCategoryName: string | null;
  placeId: string | null;
  placeName: string | null;
  placeType: PlaceType | null;
  placeWebsiteUrl: string | null;
  parentReviewId: string | null;
  orderSourceId: string | null;
  orderSourceName: string | null;
  coverPhotoPath: string | null;
  photoCount: number;
  linkedItemCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface ReviewDetail extends ReviewListItem {
  placeAddress: string | null;
  placeCity: string | null;
  photos: ReviewPhotoRecord[];
  fieldValues: ReviewFieldValueDetail[];
  parentReview: {
    id: string;
    title: string;
    rating: number;
    categoryName: string;
  } | null;
  linkedItems: ReviewListItem[];
}

interface RawReviewListRow {
  id: string;
  entry_type: EntryType;
  title: string;
  rating: number;
  notes: string | null;
  category_id: string;
  category_name: string;
  parent_category_id: string | null;
  parent_category_name: string | null;
  place_id: string | null;
  place_name: string | null;
  place_type: PlaceType | null;
  place_website_url: string | null;
  place_address?: string | null;
  place_city?: string | null;
  parent_review_id: string | null;
  order_source_id: string | null;
  order_source_name: string | null;
  cover_photo_path: string | null;
  photo_count: number;
  linked_item_count: number;
  created_at: number;
  updated_at: number;
}

interface RawPhotoRow {
  id: string;
  review_id: string;
  relative_path: string;
  width: number | null;
  height: number | null;
  caption: string | null;
  sort_order: number;
  created_at: number;
}

interface RawFieldValueRow {
  id: string;
  field_id: string;
  key: string;
  label: string;
  field_type: FieldType;
  unit: string | null;
  value_text: string | null;
  value_number: number | null;
}

const REVIEW_LIST_SELECT_SQL = `
SELECT
  r.id,
  r.entry_type,
  r.title,
  r.rating,
  r.notes,
  r.category_id,
  c.name AS category_name,
  pc.id AS parent_category_id,
  pc.name AS parent_category_name,
  r.place_id,
  p.name AS place_name,
  p.place_type AS place_type,
  p.website_url AS place_website_url,
  p.address AS place_address,
  p.city AS place_city,
  r.parent_review_id,
  r.order_source_id,
  os.name AS order_source_name,
  (
    SELECT rp.relative_path
    FROM review_photos rp
    WHERE rp.review_id = r.id
    ORDER BY rp.sort_order ASC, rp.created_at ASC
    LIMIT 1
  ) AS cover_photo_path,
  (
    SELECT COUNT(*)
    FROM review_photos rp
    WHERE rp.review_id = r.id
  ) AS photo_count,
  (
    SELECT COUNT(*)
    FROM reviews child
    WHERE child.parent_review_id = r.id
  ) AS linked_item_count,
  r.created_at,
  r.updated_at
FROM reviews r
INNER JOIN categories c ON c.id = r.category_id
LEFT JOIN categories pc ON pc.id = c.parent_category_id
LEFT JOIN places p ON p.id = r.place_id
LEFT JOIN order_sources os ON os.id = r.order_source_id
`;

export function isValidRating(rating: number): boolean {
  return (
    Number.isFinite(rating) &&
    rating >= 0.5 &&
    rating <= 5.0 &&
    Math.round(rating * 2) === rating * 2
  );
}

function mapReviewListItem(row: RawReviewListRow): ReviewListItem {
  return {
    id: row.id,
    entryType: row.entry_type,
    title: row.title,
    rating: row.rating,
    notes: row.notes,
    categoryId: row.category_id,
    categoryName: row.category_name,
    parentCategoryId: row.parent_category_id,
    parentCategoryName: row.parent_category_name,
    placeId: row.place_id,
    placeName: row.place_name,
    placeType: row.place_type,
    placeWebsiteUrl: row.place_website_url,
    parentReviewId: row.parent_review_id,
    orderSourceId: row.order_source_id,
    orderSourceName: row.order_source_name,
    coverPhotoPath: row.cover_photo_path,
    photoCount: row.photo_count,
    linkedItemCount: row.linked_item_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function resolveOrderBy(sortBy: ReviewSortBy = 'created_desc'): string {
  switch (sortBy) {
    case 'updated_desc':
      return 'ORDER BY r.updated_at DESC, r.created_at DESC';
    case 'rating_desc':
      return 'ORDER BY r.rating DESC, r.created_at DESC';
    case 'title_asc':
      return 'ORDER BY LOWER(r.title) ASC, r.created_at DESC';
    case 'created_desc':
    default:
      return 'ORDER BY r.created_at DESC, r.updated_at DESC';
  }
}

export function createReviewRepository(driver: SqlDriver) {
  return {
    async list(query: ReviewListQuery = {}): Promise<ReviewListItem[]> {
      const joins: string[] = [];
      const conditions: string[] = [];
      const params: SqlBindValue[] = [];

      if (query.search?.trim()) {
        const matchExpr = buildFtsMatchQuery(query.search);
        if (matchExpr) {
          joins.push(
            'INNER JOIN reviews_fts fts ON fts.review_id = r.id',
          );
          conditions.push('reviews_fts MATCH ?');
          params.push(matchExpr);
        }
      }

      if (query.entryType) {
        conditions.push('r.entry_type = ?');
        params.push(query.entryType);
      }

      if (query.categoryId) {
        // Parent-aware: matches direct category OR sub-categories under that parent
        conditions.push('(r.category_id = ? OR c.parent_category_id = ?)');
        params.push(query.categoryId, query.categoryId);
      }

      if (query.orderSourceId) {
        conditions.push('r.order_source_id = ?');
        params.push(query.orderSourceId);
      }

      if (query.onlineStorePlaceId) {
        conditions.push('r.place_id = ?');
        params.push(query.onlineStorePlaceId);
      }

      if (query.placeId) {
        conditions.push('r.place_id = ?');
        params.push(query.placeId);
      }

      if (query.minRating !== undefined) {
        conditions.push('r.rating >= ?');
        params.push(query.minRating);
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const orderByClause = resolveOrderBy(query.sortBy);

      const sql = `
        ${REVIEW_LIST_SELECT_SQL}
        ${joins.join('\n')}
        ${whereClause}
        ${orderByClause}
      `;

      const rows = await driver.getAllAsync<RawReviewListRow>(sql, params);
      return rows.map(mapReviewListItem);
    },

    async getById(id: string): Promise<ReviewDetail | null> {
      const row = await driver.getFirstAsync<RawReviewListRow>(
        `${REVIEW_LIST_SELECT_SQL} WHERE r.id = ?`,
        [id],
      );
      if (!row) {
        return null;
      }

      const photoRows = await driver.getAllAsync<RawPhotoRow>(
        `SELECT * FROM review_photos
         WHERE review_id = ?
         ORDER BY sort_order ASC, created_at ASC`,
        [id],
      );

      const fieldRows = await driver.getAllAsync<RawFieldValueRow>(
        `SELECT
          rfv.id,
          rfv.field_id,
          cf.key,
          cf.label,
          cf.field_type,
          cf.unit,
          rfv.value_text,
          rfv.value_number
         FROM review_field_values rfv
         INNER JOIN category_fields cf ON cf.id = rfv.field_id
         WHERE rfv.review_id = ?
         ORDER BY cf.sort_order ASC, LOWER(cf.label) ASC`,
        [id],
      );

      let parentReview: ReviewDetail['parentReview'] = null;
      if (row.parent_review_id) {
        const parentRow = await driver.getFirstAsync<{
          id: string;
          title: string;
          rating: number;
          category_name: string;
        }>(
          `SELECT r.id, r.title, r.rating, c.name AS category_name
           FROM reviews r
           INNER JOIN categories c ON c.id = r.category_id
           WHERE r.id = ?`,
          [row.parent_review_id],
        );
        if (parentRow) {
          parentReview = {
            id: parentRow.id,
            title: parentRow.title,
            rating: parentRow.rating,
            categoryName: parentRow.category_name,
          };
        }
      }

      const linkedItemRows = await driver.getAllAsync<RawReviewListRow>(
        `${REVIEW_LIST_SELECT_SQL}
         WHERE r.parent_review_id = ?
         ORDER BY r.created_at DESC`,
        [id],
      );

      return {
        ...mapReviewListItem(row),
        placeAddress: row.place_address ?? null,
        placeCity: row.place_city ?? null,
        photos: photoRows.map((p) => ({
          id: p.id,
          reviewId: p.review_id,
          relativePath: p.relative_path,
          width: p.width,
          height: p.height,
          caption: p.caption,
          sortOrder: p.sort_order,
          createdAt: p.created_at,
        })),
        fieldValues: fieldRows.map((fv) => ({
          id: fv.id,
          fieldId: fv.field_id,
          key: fv.key,
          label: fv.label,
          fieldType: fv.field_type,
          unit: fv.unit,
          valueText: fv.value_text,
          valueNumber: fv.value_number,
        })),
        parentReview,
        linkedItems: linkedItemRows.map(mapReviewListItem),
      };
    },

    async create(input: CreateReviewInput): Promise<ReviewDetail> {
      const title = input.title.trim();
      if (!title) {
        throw new Error('Review title is required');
      }
      if (!isValidRating(input.rating)) {
        throw new Error('Rating must be between 0.5 and 5.0 in 0.5 steps');
      }

      const id = generateId();
      const now = input.createdAt ?? Date.now();
      const notes = input.notes?.trim() ? input.notes.trim() : null;

      await driver.withTransactionAsync(async () => {
        await driver.runAsync(
          `INSERT INTO reviews
            (id, entry_type, title, category_id, rating, place_id, parent_review_id, order_source_id, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id,
            input.entryType,
            title,
            input.categoryId,
            input.rating,
            input.placeId ?? null,
            input.parentReviewId ?? null,
            input.orderSourceId ?? null,
            notes,
            now,
            now,
          ],
        );

        if (input.photos && input.photos.length > 0) {
          for (let index = 0; index < input.photos.length; index += 1) {
            const photo = input.photos[index];
            await driver.runAsync(
              `INSERT INTO review_photos
                (id, review_id, relative_path, width, height, caption, sort_order, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                generateId(),
                id,
                photo.relativePath,
                photo.width ?? null,
                photo.height ?? null,
                photo.caption?.trim() || null,
                photo.sortOrder ?? index,
                now,
              ],
            );
          }
        }

        if (input.fieldValues && input.fieldValues.length > 0) {
          for (const fv of input.fieldValues) {
            const valueText = fv.valueText?.trim() || null;
            const valueNumber = fv.valueNumber ?? null;
            if (valueText === null && valueNumber === null) {
              continue;
            }
            await driver.runAsync(
              `INSERT INTO review_field_values
                (id, review_id, field_id, value_text, value_number)
               VALUES (?, ?, ?, ?, ?)`,
              [generateId(), id, fv.fieldId, valueText, valueNumber],
            );
          }
        }

        await syncReviewFts(driver, id);
      });

      const created = await this.getById(id);
      if (!created) {
        throw new Error('Failed to load created review');
      }
      return created;
    },

    async update(id: string, input: UpdateReviewInput): Promise<ReviewDetail> {
      const existing = await this.getById(id);
      if (!existing) {
        throw new Error('Review not found');
      }

      const title = input.title !== undefined ? input.title.trim() : existing.title;
      if (!title) {
        throw new Error('Review title is required');
      }

      const rating = input.rating !== undefined ? input.rating : existing.rating;
      if (!isValidRating(rating)) {
        throw new Error('Rating must be between 0.5 and 5.0 in 0.5 steps');
      }

      const categoryId = input.categoryId ?? existing.categoryId;
      const placeId =
        input.placeId !== undefined ? input.placeId : existing.placeId;
      const parentReviewId =
        input.parentReviewId !== undefined
          ? input.parentReviewId
          : existing.parentReviewId;
      const orderSourceId =
        input.orderSourceId !== undefined
          ? input.orderSourceId
          : existing.orderSourceId;
      const notes =
        input.notes !== undefined
          ? input.notes?.trim() || null
          : existing.notes;
      const updatedAt = Math.max(Date.now(), existing.updatedAt + 1);

      await driver.withTransactionAsync(async () => {
        await driver.runAsync(
          `UPDATE reviews
           SET title = ?, category_id = ?, rating = ?, place_id = ?,
               parent_review_id = ?, order_source_id = ?, notes = ?, updated_at = ?
           WHERE id = ?`,
          [
            title,
            categoryId,
            rating,
            placeId,
            parentReviewId,
            orderSourceId,
            notes,
            updatedAt,
            id,
          ],
        );

        if (input.photos !== undefined) {
          await driver.runAsync('DELETE FROM review_photos WHERE review_id = ?', [
            id,
          ]);
          for (let index = 0; index < input.photos.length; index += 1) {
            const photo = input.photos[index];
            await driver.runAsync(
              `INSERT INTO review_photos
                (id, review_id, relative_path, width, height, caption, sort_order, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                generateId(),
                id,
                photo.relativePath,
                photo.width ?? null,
                photo.height ?? null,
                photo.caption?.trim() || null,
                photo.sortOrder ?? index,
                updatedAt,
              ],
            );
          }
        }

        if (input.fieldValues !== undefined) {
          await driver.runAsync(
            'DELETE FROM review_field_values WHERE review_id = ?',
            [id],
          );
          for (const fv of input.fieldValues) {
            const valueText = fv.valueText?.trim() || null;
            const valueNumber = fv.valueNumber ?? null;
            if (valueText === null && valueNumber === null) {
              continue;
            }
            await driver.runAsync(
              `INSERT INTO review_field_values
                (id, review_id, field_id, value_text, value_number)
               VALUES (?, ?, ?, ?, ?)`,
              [generateId(), id, fv.fieldId, valueText, valueNumber],
            );
          }
        }

        await syncReviewFts(driver, id);
      });

      const updated = await this.getById(id);
      if (!updated) {
        throw new Error('Failed to load updated review');
      }
      return updated;
    },

    async delete(id: string): Promise<void> {
      await driver.withTransactionAsync(async () => {
        await driver.runAsync('DELETE FROM reviews WHERE id = ?', [id]);
        await deleteReviewFts(driver, id);
      });
    },
  };
}

export type ReviewRepository = ReturnType<typeof createReviewRepository>;
