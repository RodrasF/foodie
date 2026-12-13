import {
  CURRENT_SCHEMA_VERSION,
  createFoodieRepositories,
  initializeFoodieDatabase,
  runMigrations,
  SYSTEM_ORDER_SOURCE_IDS,
} from './index';
import { createInMemorySqlDriver, type TestSqlDriver } from './test-driver';

describe('database migrations and seeding', () => {
  let driver: TestSqlDriver;

  beforeEach(() => {
    driver = createInMemorySqlDriver();
  });

  afterEach(() => {
    driver.close();
  });

  it('applies V1 migrations and sets PRAGMA user_version idempotently', async () => {
    await runMigrations(driver);
    const v1 = await driver.getFirstAsync<{ user_version: number }>(
      'PRAGMA user_version',
    );
    expect(v1?.user_version).toBe(CURRENT_SCHEMA_VERSION);

    // Re-running migrations is a safe no-op
    await runMigrations(driver);
    const vAfter = await driver.getFirstAsync<{ user_version: number }>(
      'PRAGMA user_version',
    );
    expect(vAfter?.user_version).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('rejects opening a database newer than supported schema version', async () => {
    await driver.execAsync(`PRAGMA user_version = ${CURRENT_SCHEMA_VERSION + 1};`);
    await expect(runMigrations(driver)).rejects.toThrow(/newer than supported/i);
  });

  it('seeds default categories, sub-categories, fields, and order sources idempotently', async () => {
    await initializeFoodieDatabase(driver);
    // Calling a second time must not duplicate any rows
    await initializeFoodieDatabase(driver);

    const repos = createFoodieRepositories(driver);
    const placeTree = await repos.categories.listTree('place');
    const itemTree = await repos.categories.listTree('item');
    const sources = await repos.orderSources.listAll();

    expect(placeTree.map((c) => c.name)).toEqual(['Restaurant', 'Bar', 'Cafe']);
    const barNode = placeTree.find((c) => c.id === 'bar');
    expect(barNode?.children.map((c) => c.name)).toEqual([
      'Cocktail Bar',
      'Craft Beer Bar',
      'Wine Bar',
      'Pub',
    ]);

    expect(itemTree.map((c) => c.name)).toEqual([
      'Dish',
      'Beer',
      'Wine',
      'Coffee',
      'Drink',
      'Dessert',
    ]);
    const dishNode = itemTree.find((c) => c.id === 'dish');
    expect(dishNode?.children.map((c) => c.name)).toEqual([
      'Sushi',
      'Pizza',
      'Burger',
      'Pasta',
      'Mexican',
      'Ramen',
      'Tapas',
      'Seafood',
      'BBQ',
    ]);

    expect(sources.map((s) => s.id)).toContain(SYSTEM_ORDER_SOURCE_IDS.onlineStore);
    expect(sources.find((s) => s.id === SYSTEM_ORDER_SOURCE_IDS.onlineStore)?.name).toBe(
      'Online Store',
    );
    expect(sources.map((s) => s.name)).toContain('Uber Eats');
    expect(sources.map((s) => s.name)).toContain('Glovo');
    expect(sources.map((s) => s.name)).toContain('Amazon');
  });
});
