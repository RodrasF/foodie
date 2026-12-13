import { strToU8, zipSync } from 'fflate';

import {
  BACKUP_MANIFEST_FILENAME,
  createBackupArchive,
  createFoodieRepositories,
  initializeFoodieDatabase,
  inspectBackupArchive,
  normalizeSafePhotoPath,
  restoreBackupArchive,
  SYSTEM_ORDER_SOURCE_IDS,
  type PhotoBinaryStore,
} from '@/db';
import { createInMemorySqlDriver } from '@/db/test-driver';

function createMemoryPhotoStore(
  initial: Record<string, Uint8Array> = {},
): PhotoBinaryStore & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>(Object.entries(initial));
  return {
    files,
    async readPhotoBytes(relativePath: string) {
      return files.get(relativePath) ?? null;
    },
    async writePhotoBytes(relativePath: string, bytes: Uint8Array) {
      files.set(relativePath, new Uint8Array(bytes));
    },
    async deletePhoto(relativePath: string) {
      files.delete(relativePath);
    },
  };
}

describe('local .zip backup and restore', () => {
  it('round-trips all SQLite tables, binary photos, and FTS5 index via replace mode', async () => {
    const sourceDb = createInMemorySqlDriver();
    const targetDb = createInMemorySqlDriver();

    try {
      await initializeFoodieDatabase(sourceDb);
      const sourceRepos = createFoodieRepositories(sourceDb);

      // Add custom category, sub-category, field, order source, places, and linked reviews
      const teaCat = await sourceRepos.categories.create({
        name: 'Tea',
        entryType: 'item',
      });
      const matchaCat = await sourceRepos.categories.create({
        name: 'Matcha',
        entryType: 'item',
        parentCategoryId: teaCat.id,
      });
      const gradeField = await sourceRepos.categories.createField({
        categoryId: matchaCat.id,
        key: 'grade',
        label: 'Grade',
        fieldType: 'select',
        options: ['Ceremonial', 'Culinary'],
      });
      const wolt = await sourceRepos.orderSources.create('Wolt');
      await sourceRepos.settings.setThemePreference('dark');

      const venue = await sourceRepos.places.create({
        name: 'Osteria Mozza',
        placeType: 'restaurant',
        city: 'Lisbon',
      });
      const onlineShop = await sourceRepos.places.create({
        name: 'Beerwulf',
        placeType: 'online_store',
        websiteUrl: 'https://www.beerwulf.com',
      });

      const venueReview = await sourceRepos.reviews.create({
        entryType: 'place',
        title: 'Osteria Mozza',
        categoryId: 'restaurant',
        rating: 4.5,
        placeId: venue.id,
        notes: 'Warm lighting and attentive staff',
      });

      const photoBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
      const dishReview = await sourceRepos.reviews.create({
        entryType: 'item',
        title: 'Ceremonial Uji Matcha',
        categoryId: matchaCat.id,
        rating: 5.0,
        placeId: venue.id,
        parentReviewId: venueReview.id,
        orderSourceId: wolt.id,
        notes: 'Velvety umami finish',
        photos: [
          {
            relativePath: 'photos/matcha-01.jpg',
            width: 1200,
            height: 900,
          },
        ],
        fieldValues: [{ fieldId: gradeField.id, valueText: 'Ceremonial' }],
      });

      await sourceRepos.reviews.create({
        entryType: 'item',
        title: 'Westmalle Tripel',
        categoryId: 'beer',
        rating: 4.5,
        placeId: onlineShop.id,
        orderSourceId: SYSTEM_ORDER_SOURCE_IDS.onlineStore,
      });

      const sourceStore = createMemoryPhotoStore({
        'photos/matcha-01.jpg': photoBytes,
      });

      const archive = await createBackupArchive(
        sourceDb,
        sourceStore,
        new Date('2026-12-13T16:00:00Z'),
      );

      expect(archive.fileName).toBe('foodie-backup-2026-12-13.zip');
      expect(archive.stats.reviewCount).toBe(3);
      expect(archive.stats.placeCount).toBe(2);
      expect(archive.stats.photoCount).toBe(1);

      const inspected = inspectBackupArchive(archive.zipBytes);
      expect(inspected).toEqual(archive.stats);

      // Initialize target DB with unrelated existing data + orphan photo
      await initializeFoodieDatabase(targetDb);
      const targetRepos = createFoodieRepositories(targetDb);
      await targetRepos.reviews.create({
        entryType: 'item',
        title: 'Old Local Entry',
        categoryId: 'coffee',
        rating: 3.0,
        photos: [{ relativePath: 'photos/orphan.jpg' }],
      });

      const targetStore = createMemoryPhotoStore({
        'photos/orphan.jpg': new Uint8Array([9, 9, 9]),
      });

      const restored = await restoreBackupArchive(
        targetDb,
        archive.zipBytes,
        'replace',
        targetStore,
      );

      expect(restored.mode).toBe('replace');
      expect(restored.restoredPhotos).toBe(1);

      // Orphan photo removed, backed-up photo bytes restored identically
      expect(targetStore.files.has('photos/orphan.jpg')).toBe(false);
      expect(Array.from(targetStore.files.get('photos/matcha-01.jpg') ?? [])).toEqual(
        Array.from(photoBytes),
      );

      // Verify restored relational data, theme setting, and parent-child review link
      expect(await targetRepos.settings.getThemePreference()).toBe('dark');
      const restoredDish = await targetRepos.reviews.getById(dishReview.id);
      expect(restoredDish).not.toBeNull();
      expect(restoredDish?.parentReview?.id).toBe(venueReview.id);
      expect(restoredDish?.orderSourceName).toBe('Wolt');
      expect(restoredDish?.photos[0]?.relativePath).toBe('photos/matcha-01.jpg');
      expect(restoredDish?.fieldValues[0]?.valueText).toBe('Ceremonial');

      // Verify FTS5 index was rebuilt cleanly after restore
      const ftsMatches = await targetRepos.reviews.list({ search: 'Ceremonial' });
      expect(ftsMatches.map((r) => r.id)).toEqual([dishReview.id]);

      const oldMatches = await targetRepos.reviews.list({ search: 'Old Local' });
      expect(oldMatches).toHaveLength(0);
    } finally {
      sourceDb.close();
      targetDb.close();
    }
  });

  it('merges an archive into an existing database without losing local entries or colliding on names', async () => {
    const deviceA = createInMemorySqlDriver();
    const deviceB = createInMemorySqlDriver();

    try {
      await initializeFoodieDatabase(deviceA);
      await initializeFoodieDatabase(deviceB);

      const reposA = createFoodieRepositories(deviceA);
      const reposB = createFoodieRepositories(deviceB);

      // Both devices independently created a custom order source named "Wolt"
      const woltA = await reposA.orderSources.create('Wolt');
      const woltB = await reposB.orderSources.create('Wolt');
      expect(woltA.id).not.toBe(woltB.id);

      const reviewA = await reposA.reviews.create({
        entryType: 'item',
        title: 'Spicy Salmon Roll',
        categoryId: 'dish-sushi',
        rating: 4.5,
        orderSourceId: woltA.id,
        photos: [{ relativePath: 'photos/from-a.jpg' }],
      });

      const reviewB = await reposB.reviews.create({
        entryType: 'item',
        title: 'Margherita Pizza',
        categoryId: 'dish-pizza',
        rating: 4.0,
        orderSourceId: woltB.id,
        photos: [{ relativePath: 'photos/from-b.jpg' }],
      });

      const storeA = createMemoryPhotoStore({
        'photos/from-a.jpg': new Uint8Array([1, 2, 3]),
      });
      const storeB = createMemoryPhotoStore({
        'photos/from-b.jpg': new Uint8Array([4, 5, 6]),
      });

      const archiveA = await createBackupArchive(deviceA, storeA);
      await restoreBackupArchive(deviceB, archiveA.zipBytes, 'merge', storeB);

      const allReviews = await reposB.reviews.list();
      expect(allReviews.map((r) => r.id).sort()).toEqual(
        [reviewA.id, reviewB.id].sort(),
      );
      expect(storeB.files.has('photos/from-a.jpg')).toBe(true);
      expect(storeB.files.has('photos/from-b.jpg')).toBe(true);

      // Both reviews searchable via rebuilt FTS5 index
      const sushiHits = await reposB.reviews.list({ search: 'Salmon' });
      expect(sushiHits.map((r) => r.id)).toEqual([reviewA.id]);
      const pizzaHits = await reposB.reviews.list({ search: 'Margherita' });
      expect(pizzaHits.map((r) => r.id)).toEqual([reviewB.id]);
    } finally {
      deviceA.close();
      deviceB.close();
    }
  });

  it('rejects malformed archives and unsafe zip-slip photo paths', () => {
    expect(() => inspectBackupArchive(new Uint8Array([1, 2, 3]))).toThrow(
      /not a valid \.zip/i,
    );

    const missingManifest = zipSync({
      'photos/a.jpg': new Uint8Array([1, 2]),
    });
    expect(() => inspectBackupArchive(missingManifest)).toThrow(
      /missing "backup\.json"/i,
    );

    const badVersion = zipSync({
      [BACKUP_MANIFEST_FILENAME]: strToU8(
        JSON.stringify({
          formatVersion: 99,
          schemaVersion: 1,
          exportedAt: '2026-12-13T00:00:00Z',
          tables: {},
        }),
      ),
    });
    expect(() => inspectBackupArchive(badVersion)).toThrow(
      /Unsupported backup format version/i,
    );

    expect(() => normalizeSafePhotoPath('../secret.jpg')).toThrow(
      /Invalid photo path/i,
    );
    expect(() => normalizeSafePhotoPath('photos/sub/nested.jpg')).toThrow(
      /Invalid photo path/i,
    );
    expect(normalizeSafePhotoPath('photos/valid_photo-1.jpg')).toBe(
      'photos/valid_photo-1.jpg',
    );
  });
});
