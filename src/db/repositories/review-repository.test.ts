import {
  createFoodieRepositories,
  initializeFoodieDatabase,
  isValidRating,
  SYSTEM_ORDER_SOURCE_IDS,
  type FoodieRepositories,
} from '../index';
import { createInMemorySqlDriver, type TestSqlDriver } from '../test-driver';

describe('review, place, order source, and settings repositories', () => {
  let driver: TestSqlDriver;
  let repos: FoodieRepositories;

  beforeEach(async () => {
    driver = createInMemorySqlDriver();
    await initializeFoodieDatabase(driver);
    repos = createFoodieRepositories(driver);
  });

  afterEach(() => {
    driver.close();
  });

  it('validates half-star ratings between 0.5 and 5.0', () => {
    expect(isValidRating(0.5)).toBe(true);
    expect(isValidRating(4.5)).toBe(true);
    expect(isValidRating(5.0)).toBe(true);
    expect(isValidRating(0)).toBe(false);
    expect(isValidRating(5.5)).toBe(false);
    expect(isValidRating(4.3)).toBe(false);
  });

  it('links restaurant and plate reviews bidirectionally and preserves plates if venue review is deleted', async () => {
    const osteria = await repos.places.create({
      name: 'Osteria Mozza',
      placeType: 'restaurant',
      address: 'Rua da Escola Politecnica 42',
      city: 'Lisbon',
    });

    const venueReview = await repos.reviews.create({
      entryType: 'place',
      title: 'Osteria Mozza',
      categoryId: 'restaurant',
      rating: 4.5,
      placeId: osteria.id,
      orderSourceId: SYSTEM_ORDER_SOURCE_IDS.inPerson,
      notes: 'Warm lighting with friends.',
      photos: [
        { relativePath: 'photos/osteria-1.jpg', sortOrder: 0 },
        { relativePath: 'photos/osteria-2.jpg', sortOrder: 1 },
      ],
      fieldValues: [
        { fieldId: 'f-restaurant-cuisine', valueText: 'Italian' },
        { fieldId: 'f-restaurant-ambiance', valueNumber: 5, valueText: '5' },
      ],
      createdAt: 1000,
    });

    const burrata = await repos.reviews.create({
      entryType: 'item',
      title: 'Truffle Burrata',
      categoryId: 'dish-pasta',
      rating: 5.0,
      placeId: osteria.id,
      parentReviewId: venueReview.id,
      orderSourceId: SYSTEM_ORDER_SOURCE_IDS.inPerson,
      notes: 'Creamy center with grilled sourdough.',
      fieldValues: [
        { fieldId: 'f-dish-price', valueNumber: 18, valueText: '18' },
      ],
      createdAt: 2000,
    });

    const hydratedVenue = await repos.reviews.getById(venueReview.id);
    expect(hydratedVenue?.linkedItemCount).toBe(1);
    expect(hydratedVenue?.linkedItems.map((i) => i.title)).toEqual([
      'Truffle Burrata',
    ]);
    expect(hydratedVenue?.photos).toHaveLength(2);
    expect(hydratedVenue?.fieldValues.map((f) => f.key)).toEqual([
      'cuisine',
      'ambiance',
    ]);

    const hydratedPlate = await repos.reviews.getById(burrata.id);
    expect(hydratedPlate?.parentReview?.id).toBe(venueReview.id);
    expect(hydratedPlate?.parentCategoryName).toBe('Dish');
    expect(hydratedPlate?.categoryName).toBe('Pasta');

    // Deleting the restaurant review must NOT delete the linked plate
    await repos.reviews.delete(venueReview.id);
    const remainingPlate = await repos.reviews.getById(burrata.id);
    expect(remainingPlate).not.toBeNull();
    expect(remainingPlate?.parentReviewId).toBeNull();
    expect(remainingPlate?.placeId).toBe(osteria.id);
  });

  it('supports parent-aware category filters, nested online-store filters, FTS5 search, and sorting', async () => {
    const koi = await repos.places.create({
      name: 'Koi Sushi Lab',
      placeType: 'restaurant',
      city: 'Lisbon',
    });
    const beerwulf = await repos.places.create({
      name: 'Beerwulf',
      placeType: 'online_store',
      websiteUrl: 'https://www.beerwulf.com',
    });
    const nomad = await repos.places.create({
      name: 'NOMAD Coffee Shop',
      placeType: 'online_store',
      websiteUrl: 'https://nomadcoffee.es',
    });
    // Unused online store should not show up in listOnlineStoresWithReviews
    await repos.places.create({
      name: 'Unused Store',
      placeType: 'online_store',
      websiteUrl: 'https://unused.example.com',
    });

    const sushi = await repos.reviews.create({
      entryType: 'item',
      title: 'Salmon & Toro Nigiri Set',
      categoryId: 'dish-sushi',
      rating: 4.5,
      placeId: koi.id,
      orderSourceId: SYSTEM_ORDER_SOURCE_IDS.uberEats,
      notes: 'Arrived fresh and cold.',
      createdAt: 1000,
    });

    const burger = await repos.reviews.create({
      entryType: 'item',
      title: 'Double Smash Burger',
      categoryId: 'dish-burger',
      rating: 4.0,
      orderSourceId: SYSTEM_ORDER_SOURCE_IDS.glovo,
      createdAt: 2000,
    });

    const beer = await repos.reviews.create({
      entryType: 'item',
      title: 'Westmalle Trappist Tripel',
      categoryId: 'beer',
      rating: 5.0,
      placeId: beerwulf.id,
      orderSourceId: SYSTEM_ORDER_SOURCE_IDS.onlineStore,
      fieldValues: [
        { fieldId: 'f-beer-brewery', valueText: 'Brouwerij der Trappisten' },
        { fieldId: 'f-beer-abv', valueNumber: 9.5, valueText: '9.5' },
      ],
      createdAt: 3000,
    });

    const coffee = await repos.reviews.create({
      entryType: 'item',
      title: 'Colombia Huila Beans',
      categoryId: 'coffee',
      rating: 4.5,
      placeId: nomad.id,
      orderSourceId: SYSTEM_ORDER_SOURCE_IDS.onlineStore,
      createdAt: 4000,
    });

    // Parent category "dish" matches both Sushi and Burger sub-categories
    const allDishes = await repos.reviews.list({ categoryId: 'dish' });
    expect(allDishes.map((r) => r.id)).toEqual([burger.id, sushi.id]);

    // Specific sub-category narrows strictly to Sushi
    const onlySushi = await repos.reviews.list({ categoryId: 'dish-sushi' });
    expect(onlySushi.map((r) => r.id)).toEqual([sushi.id]);

    // Dynamic Online Store list returns only stores with reviews
    const onlineStores = await repos.places.listOnlineStoresWithReviews();
    expect(onlineStores.map((p) => p.name)).toEqual([
      'Beerwulf',
      'NOMAD Coffee Shop',
    ]);

    // Ordered From -> Online Store returns both Beerwulf and NOMAD reviews
    const allOnline = await repos.reviews.list({
      orderSourceId: SYSTEM_ORDER_SOURCE_IDS.onlineStore,
    });
    expect(allOnline.map((r) => r.id)).toEqual([coffee.id, beer.id]);

    // Nested Ordered From -> Online Store -> Beerwulf narrows strictly to Beerwulf
    const onlyBeerwulf = await repos.reviews.list({
      orderSourceId: SYSTEM_ORDER_SOURCE_IDS.onlineStore,
      onlineStorePlaceId: beerwulf.id,
    });
    expect(onlyBeerwulf.map((r) => r.id)).toEqual([beer.id]);

    // FTS5 search across food name, restaurant name, parent category, and extra fields
    expect((await repos.reviews.list({ search: 'koi' })).map((r) => r.id)).toEqual([
      sushi.id,
    ]);
    expect((await repos.reviews.list({ search: 'dish' })).map((r) => r.id)).toEqual([
      burger.id,
      sushi.id,
    ]);
    expect(
      (await repos.reviews.list({ search: 'Trappist' })).map((r) => r.id),
    ).toEqual([beer.id]);
    expect(
      (await repos.reviews.list({ search: 'nomadcoffee' })).map((r) => r.id),
    ).toEqual([coffee.id]);

    // Updating a place name refreshes FTS5 index for its reviews
    await repos.places.update(koi.id, { name: 'Koi Omakase Bar' });
    expect(
      (await repos.reviews.list({ search: 'Omakase' })).map((r) => r.id),
    ).toEqual([sushi.id]);

    // Sorting checks
    const byRating = await repos.reviews.list({ sortBy: 'rating_desc' });
    expect(byRating[0].id).toBe(beer.id);

    const byTitle = await repos.reviews.list({ sortBy: 'title_asc' });
    expect(byTitle.map((r) => r.title)).toEqual([
      'Colombia Huila Beans',
      'Double Smash Burger',
      'Salmon & Toro Nigiri Set',
      'Westmalle Trappist Tripel',
    ]);
  });

  it('persists theme preference in app_settings and supports custom order sources', async () => {
    expect(await repos.settings.getThemePreference()).toBe('system');
    await repos.settings.setThemePreference('dark');
    expect(await repos.settings.getThemePreference()).toBe('dark');

    const wolt = await repos.orderSources.create('Wolt');
    expect(wolt.isSystem).toBe(false);
    await repos.orderSources.delete(wolt.id);
    expect(await repos.orderSources.getById(wolt.id)).toBeNull();

    await expect(
      repos.orderSources.delete(SYSTEM_ORDER_SOURCE_IDS.uberEats),
    ).rejects.toThrow(/System order sources cannot be deleted/i);
  });
});
