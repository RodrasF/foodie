import type { SqlDriver } from './driver';
import { runMigrations } from './migrations';
import {
  createCategoryRepository,
  type CategoryRepository,
} from './repositories/category-repository';
import {
  createOrderSourceRepository,
  type OrderSourceRepository,
} from './repositories/order-source-repository';
import {
  createPlaceRepository,
  type PlaceRepository,
} from './repositories/place-repository';
import {
  createReviewRepository,
  type ReviewRepository,
} from './repositories/review-repository';
import {
  createSettingsRepository,
  type SettingsRepository,
} from './repositories/settings-repository';
import { seedDefaults } from './seed';

export interface FoodieRepositories {
  driver: SqlDriver;
  categories: CategoryRepository;
  places: PlaceRepository;
  orderSources: OrderSourceRepository;
  reviews: ReviewRepository;
  settings: SettingsRepository;
}

export async function initializeFoodieDatabase(
  driver: SqlDriver,
): Promise<void> {
  await runMigrations(driver);
  await seedDefaults(driver);
}

export function createFoodieRepositories(
  driver: SqlDriver,
): FoodieRepositories {
  return {
    driver,
    categories: createCategoryRepository(driver),
    places: createPlaceRepository(driver),
    orderSources: createOrderSourceRepository(driver),
    reviews: createReviewRepository(driver),
    settings: createSettingsRepository(driver),
  };
}

export * from './backup';
export { createExpoSqlDriver, type SqlDriver } from './driver';
export { buildFtsMatchQuery, rebuildAllFts, syncReviewFts } from './fts';
export { CURRENT_SCHEMA_VERSION, runMigrations } from './migrations';
export * from './repositories/category-repository';
export * from './repositories/order-source-repository';
export * from './repositories/place-repository';
export * from './repositories/review-repository';
export * from './repositories/settings-repository';
export * from './schema';
export { seedDefaults, SYSTEM_ORDER_SOURCE_IDS } from './seed';
