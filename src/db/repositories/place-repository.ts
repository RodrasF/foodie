import type { SqlBindValue, SqlDriver } from '../driver';
import { syncFtsForPlace, syncReviewFts } from '../fts';
import { generateId } from '../id';
import type { PlaceType } from '../schema';

export interface PlaceRecord {
  id: string;
  name: string;
  placeType: PlaceType;
  address: string | null;
  city: string | null;
  websiteUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface PlaceSummary extends PlaceRecord {
  reviewCount: number;
  averageRating: number | null;
  lastReviewedAt: number | null;
  latestVenueReviewId: string | null;
}

export interface CreatePlaceInput {
  name: string;
  placeType: PlaceType;
  address?: string | null;
  city?: string | null;
  websiteUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string | null;
}

export interface UpdatePlaceInput {
  name?: string;
  placeType?: PlaceType;
  address?: string | null;
  city?: string | null;
  websiteUrl?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string | null;
}

interface RawPlaceRow {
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

interface RawPlaceSummaryRow extends RawPlaceRow {
  review_count: number;
  average_rating: number | null;
  last_reviewed_at: number | null;
  latest_venue_review_id: string | null;
}

function mapPlace(row: RawPlaceRow): PlaceRecord {
  return {
    id: row.id,
    name: row.name,
    placeType: row.place_type,
    address: row.address,
    city: row.city,
    websiteUrl: row.website_url,
    latitude: row.latitude,
    longitude: row.longitude,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPlaceSummary(row: RawPlaceSummaryRow): PlaceSummary {
  return {
    ...mapPlace(row),
    reviewCount: row.review_count,
    averageRating: row.average_rating,
    lastReviewedAt: row.last_reviewed_at,
    latestVenueReviewId: row.latest_venue_review_id,
  };
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function createPlaceRepository(driver: SqlDriver) {
  return {
    async getById(id: string): Promise<PlaceRecord | null> {
      const row = await driver.getFirstAsync<RawPlaceRow>(
        'SELECT * FROM places WHERE id = ?',
        [id],
      );
      return row ? mapPlace(row) : null;
    },

    async listSummaries(options?: {
      search?: string;
      placeType?: PlaceType;
    }): Promise<PlaceSummary[]> {
      const conditions: string[] = [];
      const params: SqlBindValue[] = [];

      if (options?.placeType) {
        conditions.push('p.place_type = ?');
        params.push(options.placeType);
      }

      if (options?.search?.trim()) {
        const pattern = `%${options.search.trim().toLowerCase()}%`;
        conditions.push(
          `(LOWER(p.name) LIKE ? OR LOWER(COALESCE(p.address, '')) LIKE ? OR LOWER(COALESCE(p.city, '')) LIKE ? OR LOWER(COALESCE(p.website_url, '')) LIKE ?)`,
        );
        params.push(pattern, pattern, pattern, pattern);
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const rows = await driver.getAllAsync<RawPlaceSummaryRow>(
        `SELECT
          p.*,
          COUNT(r.id) AS review_count,
          ROUND(AVG(r.rating), 2) AS average_rating,
          MAX(r.created_at) AS last_reviewed_at,
          (
            SELECT vr.id
            FROM reviews vr
            WHERE vr.place_id = p.id AND vr.entry_type = 'place'
            ORDER BY vr.created_at DESC
            LIMIT 1
          ) AS latest_venue_review_id
        FROM places p
        LEFT JOIN reviews r ON r.place_id = p.id
        ${whereClause}
        GROUP BY p.id
        ORDER BY COALESCE(MAX(r.created_at), p.updated_at) DESC, LOWER(p.name) ASC`,
        params,
      );

      return rows.map(mapPlaceSummary);
    },

    /**
     * Lists online store places that have been referenced by at least one review.
     * Powers the dynamic "Ordered From -> Online Store" sub-filter without data duplication.
     */
    async listOnlineStoresWithReviews(): Promise<PlaceRecord[]> {
      const rows = await driver.getAllAsync<RawPlaceRow>(
        `SELECT DISTINCT p.*
         FROM places p
         INNER JOIN reviews r ON r.place_id = p.id
         WHERE p.place_type = 'online_store'
         ORDER BY LOWER(p.name) ASC`,
      );
      return rows.map(mapPlace);
    },

    async create(input: CreatePlaceInput): Promise<PlaceRecord> {
      const name = input.name.trim();
      if (!name) {
        throw new Error('Place name is required');
      }

      const id = generateId();
      const now = Date.now();
      const address = normalizeOptionalText(input.address);
      const city = normalizeOptionalText(input.city);
      const websiteUrl = normalizeOptionalText(input.websiteUrl);
      const notes = normalizeOptionalText(input.notes);
      const latitude = input.latitude ?? null;
      const longitude = input.longitude ?? null;

      await driver.runAsync(
        `INSERT INTO places
          (id, name, place_type, address, city, website_url, latitude, longitude, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          name,
          input.placeType,
          address,
          city,
          websiteUrl,
          latitude,
          longitude,
          notes,
          now,
          now,
        ],
      );

      return {
        id,
        name,
        placeType: input.placeType,
        address,
        city,
        websiteUrl,
        latitude,
        longitude,
        notes,
        createdAt: now,
        updatedAt: now,
      };
    },

    async update(id: string, input: UpdatePlaceInput): Promise<PlaceRecord> {
      const existing = await this.getById(id);
      if (!existing) {
        throw new Error('Place not found');
      }

      const name = input.name !== undefined ? input.name.trim() : existing.name;
      if (!name) {
        throw new Error('Place name is required');
      }

      const updated: PlaceRecord = {
        ...existing,
        name,
        placeType: input.placeType ?? existing.placeType,
        address:
          input.address !== undefined
            ? normalizeOptionalText(input.address)
            : existing.address,
        city:
          input.city !== undefined
            ? normalizeOptionalText(input.city)
            : existing.city,
        websiteUrl:
          input.websiteUrl !== undefined
            ? normalizeOptionalText(input.websiteUrl)
            : existing.websiteUrl,
        latitude:
          input.latitude !== undefined ? input.latitude : existing.latitude,
        longitude:
          input.longitude !== undefined ? input.longitude : existing.longitude,
        notes:
          input.notes !== undefined
            ? normalizeOptionalText(input.notes)
            : existing.notes,
        updatedAt: Date.now(),
      };

      await driver.withTransactionAsync(async () => {
        await driver.runAsync(
          `UPDATE places
           SET name = ?, place_type = ?, address = ?, city = ?, website_url = ?,
               latitude = ?, longitude = ?, notes = ?, updated_at = ?
           WHERE id = ?`,
          [
            updated.name,
            updated.placeType,
            updated.address,
            updated.city,
            updated.websiteUrl,
            updated.latitude,
            updated.longitude,
            updated.notes,
            updated.updatedAt,
            id,
          ],
        );
        await syncFtsForPlace(driver, id);
      });

      return updated;
    },

    async delete(id: string): Promise<void> {
      const affected = await driver.getAllAsync<{ id: string }>(
        'SELECT id FROM reviews WHERE place_id = ?',
        [id],
      );

      await driver.withTransactionAsync(async () => {
        await driver.runAsync('DELETE FROM places WHERE id = ?', [id]);
        for (const row of affected) {
          await syncReviewFts(driver, row.id);
        }
      });
    },
  };
}

export type PlaceRepository = ReturnType<typeof createPlaceRepository>;
