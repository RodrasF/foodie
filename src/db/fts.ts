import type { SqlDriver } from './driver';

interface FtsSourceRow {
  review_id: string;
  title: string;
  category_name: string;
  parent_category_name: string | null;
  place_name: string | null;
  place_website: string | null;
  order_source_name: string | null;
  notes: string | null;
  extra_values: string | null;
}

/**
 * Converts free-form user search text into a safe SQLite FTS5 prefix MATCH expression.
 * Returns null when the input contains no searchable tokens.
 */
export function buildFtsMatchQuery(rawQuery: string): string | null {
  const cleaned = rawQuery
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

  if (!cleaned) {
    return null;
  }

  const tokens = cleaned
    .split(/\s+/)
    .filter((token) => token.length > 0)
    .map((token) => `"${token.replace(/"/g, '""')}"*`);

  return tokens.length > 0 ? tokens.join(' ') : null;
}

const FTS_SELECT_SQL = `
SELECT
  r.id AS review_id,
  r.title AS title,
  c.name AS category_name,
  pc.name AS parent_category_name,
  p.name AS place_name,
  p.website_url AS place_website,
  os.name AS order_source_name,
  r.notes AS notes,
  (
    SELECT GROUP_CONCAT(COALESCE(rfv.value_text, CAST(rfv.value_number AS TEXT)), ' ')
    FROM review_field_values rfv
    WHERE rfv.review_id = r.id
  ) AS extra_values
FROM reviews r
INNER JOIN categories c ON c.id = r.category_id
LEFT JOIN categories pc ON pc.id = c.parent_category_id
LEFT JOIN places p ON p.id = r.place_id
LEFT JOIN order_sources os ON os.id = r.order_source_id
`;

export async function deleteReviewFts(
  driver: SqlDriver,
  reviewId: string,
): Promise<void> {
  await driver.runAsync('DELETE FROM reviews_fts WHERE review_id = ?', [reviewId]);
}

export async function syncReviewFts(
  driver: SqlDriver,
  reviewId: string,
): Promise<void> {
  await deleteReviewFts(driver, reviewId);

  const row = await driver.getFirstAsync<FtsSourceRow>(
    `${FTS_SELECT_SQL} WHERE r.id = ?`,
    [reviewId],
  );
  if (!row) {
    return;
  }

  await driver.runAsync(
    `INSERT INTO reviews_fts (
      review_id,
      title,
      category_name,
      parent_category_name,
      place_name,
      place_website,
      order_source_name,
      notes,
      extra_values
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      row.review_id,
      row.title,
      row.category_name,
      row.parent_category_name ?? '',
      row.place_name ?? '',
      row.place_website ?? '',
      row.order_source_name ?? '',
      row.notes ?? '',
      row.extra_values ?? '',
    ],
  );
}

export async function syncFtsForPlace(
  driver: SqlDriver,
  placeId: string,
): Promise<void> {
  const rows = await driver.getAllAsync<{ id: string }>(
    'SELECT id FROM reviews WHERE place_id = ?',
    [placeId],
  );
  for (const row of rows) {
    await syncReviewFts(driver, row.id);
  }
}

export async function rebuildAllFts(driver: SqlDriver): Promise<void> {
  await driver.runAsync('DELETE FROM reviews_fts');
  const rows = await driver.getAllAsync<FtsSourceRow>(FTS_SELECT_SQL);

  for (const row of rows) {
    await driver.runAsync(
      `INSERT INTO reviews_fts (
        review_id,
        title,
        category_name,
        parent_category_name,
        place_name,
        place_website,
        order_source_name,
        notes,
        extra_values
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        row.review_id,
        row.title,
        row.category_name,
        row.parent_category_name ?? '',
        row.place_name ?? '',
        row.place_website ?? '',
        row.order_source_name ?? '',
        row.notes ?? '',
        row.extra_values ?? '',
      ],
    );
  }
}
