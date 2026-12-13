import type { SqlDriver } from './driver';
import type { EntryType, FieldType } from './schema';

interface SeedCategory {
  id: string;
  parentCategoryId: string | null;
  name: string;
  entryType: EntryType;
  icon: string;
  sortOrder: number;
}

interface SeedField {
  id: string;
  categoryId: string;
  key: string;
  label: string;
  fieldType: FieldType;
  unit?: string;
  options?: string[];
  sortOrder: number;
}

interface SeedOrderSource {
  id: string;
  name: string;
  sortOrder: number;
}

export const SYSTEM_ORDER_SOURCE_IDS = {
  inPerson: 'in-person',
  uberEats: 'uber-eats',
  glovo: 'glovo',
  boltFood: 'bolt-food',
  onlineStore: 'online-store',
  amazon: 'amazon',
  supermarket: 'supermarket',
  takeaway: 'takeaway',
} as const;

const SEED_CATEGORIES: SeedCategory[] = [
  // Place top-level categories
  { id: 'restaurant', parentCategoryId: null, name: 'Restaurant', entryType: 'place', icon: 'restaurant', sortOrder: 10 },
  { id: 'bar', parentCategoryId: null, name: 'Bar', entryType: 'place', icon: 'local-bar', sortOrder: 20 },
  { id: 'cafe', parentCategoryId: null, name: 'Cafe', entryType: 'place', icon: 'local-cafe', sortOrder: 30 },

  // Bar sub-categories
  { id: 'bar-cocktail', parentCategoryId: 'bar', name: 'Cocktail Bar', entryType: 'place', icon: 'local-bar', sortOrder: 10 },
  { id: 'bar-craft-beer', parentCategoryId: 'bar', name: 'Craft Beer Bar', entryType: 'place', icon: 'sports-bar', sortOrder: 20 },
  { id: 'bar-wine', parentCategoryId: 'bar', name: 'Wine Bar', entryType: 'place', icon: 'wine-bar', sortOrder: 30 },
  { id: 'bar-pub', parentCategoryId: 'bar', name: 'Pub', entryType: 'place', icon: 'sports-bar', sortOrder: 40 },

  // Food & Drink top-level categories
  { id: 'dish', parentCategoryId: null, name: 'Dish', entryType: 'item', icon: 'dinner-dining', sortOrder: 100 },
  { id: 'beer', parentCategoryId: null, name: 'Beer', entryType: 'item', icon: 'sports-bar', sortOrder: 110 },
  { id: 'wine', parentCategoryId: null, name: 'Wine', entryType: 'item', icon: 'wine-bar', sortOrder: 120 },
  { id: 'coffee', parentCategoryId: null, name: 'Coffee', entryType: 'item', icon: 'coffee', sortOrder: 130 },
  { id: 'drink', parentCategoryId: null, name: 'Drink', entryType: 'item', icon: 'local-bar', sortOrder: 140 },
  { id: 'dessert', parentCategoryId: null, name: 'Dessert', entryType: 'item', icon: 'icecream', sortOrder: 150 },

  // Dish sub-categories
  { id: 'dish-sushi', parentCategoryId: 'dish', name: 'Sushi', entryType: 'item', icon: 'set-meal', sortOrder: 10 },
  { id: 'dish-pizza', parentCategoryId: 'dish', name: 'Pizza', entryType: 'item', icon: 'local-pizza', sortOrder: 20 },
  { id: 'dish-burger', parentCategoryId: 'dish', name: 'Burger', entryType: 'item', icon: 'lunch-dining', sortOrder: 30 },
  { id: 'dish-pasta', parentCategoryId: 'dish', name: 'Pasta', entryType: 'item', icon: 'ramen-dining', sortOrder: 40 },
  { id: 'dish-mexican', parentCategoryId: 'dish', name: 'Mexican', entryType: 'item', icon: 'restaurant-menu', sortOrder: 50 },
  { id: 'dish-ramen', parentCategoryId: 'dish', name: 'Ramen', entryType: 'item', icon: 'ramen-dining', sortOrder: 60 },
  { id: 'dish-tapas', parentCategoryId: 'dish', name: 'Tapas', entryType: 'item', icon: 'tapas', sortOrder: 70 },
  { id: 'dish-seafood', parentCategoryId: 'dish', name: 'Seafood', entryType: 'item', icon: 'set-meal', sortOrder: 80 },
  { id: 'dish-bbq', parentCategoryId: 'dish', name: 'BBQ', entryType: 'item', icon: 'outdoor-grill', sortOrder: 90 },

  // Wine sub-categories
  { id: 'wine-red', parentCategoryId: 'wine', name: 'Red', entryType: 'item', icon: 'wine-bar', sortOrder: 10 },
  { id: 'wine-white', parentCategoryId: 'wine', name: 'White', entryType: 'item', icon: 'wine-bar', sortOrder: 20 },
  { id: 'wine-rose', parentCategoryId: 'wine', name: 'Rose', entryType: 'item', icon: 'wine-bar', sortOrder: 30 },
  { id: 'wine-sparkling', parentCategoryId: 'wine', name: 'Sparkling', entryType: 'item', icon: 'wine-bar', sortOrder: 40 },

  // Drink sub-categories
  { id: 'drink-cocktail', parentCategoryId: 'drink', name: 'Cocktail', entryType: 'item', icon: 'local-bar', sortOrder: 10 },
  { id: 'drink-spirit', parentCategoryId: 'drink', name: 'Spirit', entryType: 'item', icon: 'liquor', sortOrder: 20 },
  { id: 'drink-tea', parentCategoryId: 'drink', name: 'Tea', entryType: 'item', icon: 'emoji-food-beverage', sortOrder: 30 },
  { id: 'drink-soft', parentCategoryId: 'drink', name: 'Soft Drink', entryType: 'item', icon: 'local-drink', sortOrder: 40 },

  // Dessert sub-categories
  { id: 'dessert-pastry', parentCategoryId: 'dessert', name: 'Pastry', entryType: 'item', icon: 'bakery-dining', sortOrder: 10 },
  { id: 'dessert-ice-cream', parentCategoryId: 'dessert', name: 'Ice Cream', entryType: 'item', icon: 'icecream', sortOrder: 20 },
  { id: 'dessert-cake', parentCategoryId: 'dessert', name: 'Cake', entryType: 'item', icon: 'cake', sortOrder: 30 },
];

const SEED_FIELDS: SeedField[] = [
  // Restaurant
  { id: 'f-restaurant-cuisine', categoryId: 'restaurant', key: 'cuisine', label: 'Cuisine', fieldType: 'text', sortOrder: 10 },
  { id: 'f-restaurant-ambiance', categoryId: 'restaurant', key: 'ambiance', label: 'Ambiance', fieldType: 'rating', sortOrder: 20 },
  { id: 'f-restaurant-service', categoryId: 'restaurant', key: 'service', label: 'Service', fieldType: 'rating', sortOrder: 30 },
  { id: 'f-restaurant-price-tier', categoryId: 'restaurant', key: 'price_tier', label: 'Price Tier', fieldType: 'select', options: ['$', '$$', '$$$', '$$$$'], sortOrder: 40 },
  { id: 'f-restaurant-would-return', categoryId: 'restaurant', key: 'would_return', label: 'Would Return', fieldType: 'boolean', sortOrder: 50 },

  // Bar
  { id: 'f-bar-ambiance', categoryId: 'bar', key: 'ambiance', label: 'Ambiance', fieldType: 'rating', sortOrder: 10 },
  { id: 'f-bar-drink-selection', categoryId: 'bar', key: 'drink_selection', label: 'Drink Selection', fieldType: 'rating', sortOrder: 20 },
  { id: 'f-bar-service', categoryId: 'bar', key: 'service', label: 'Service', fieldType: 'rating', sortOrder: 30 },
  { id: 'f-bar-price-tier', categoryId: 'bar', key: 'price_tier', label: 'Price Tier', fieldType: 'select', options: ['$', '$$', '$$$', '$$$$'], sortOrder: 40 },
  { id: 'f-bar-would-return', categoryId: 'bar', key: 'would_return', label: 'Would Return', fieldType: 'boolean', sortOrder: 50 },

  // Cafe
  { id: 'f-cafe-ambiance', categoryId: 'cafe', key: 'ambiance', label: 'Ambiance', fieldType: 'rating', sortOrder: 10 },
  { id: 'f-cafe-coffee-quality', categoryId: 'cafe', key: 'coffee_quality', label: 'Coffee Quality', fieldType: 'rating', sortOrder: 20 },
  { id: 'f-cafe-wifi', categoryId: 'cafe', key: 'work_friendly', label: 'Wi-Fi / Work Friendly', fieldType: 'boolean', sortOrder: 30 },
  { id: 'f-cafe-price-tier', categoryId: 'cafe', key: 'price_tier', label: 'Price Tier', fieldType: 'select', options: ['$', '$$', '$$$', '$$$$'], sortOrder: 40 },

  // Dish (inherited by all Dish sub-categories)
  { id: 'f-dish-price', categoryId: 'dish', key: 'price', label: 'Price', fieldType: 'number', unit: 'EUR', sortOrder: 10 },
  { id: 'f-dish-portion', categoryId: 'dish', key: 'portion', label: 'Portion', fieldType: 'select', options: ['Small', 'Regular', 'Shareable'], sortOrder: 20 },
  { id: 'f-dish-course', categoryId: 'dish', key: 'course', label: 'Course', fieldType: 'select', options: ['Starter', 'Main', 'Side'], sortOrder: 30 },
  { id: 'f-dish-dietary', categoryId: 'dish', key: 'dietary', label: 'Dietary', fieldType: 'text', sortOrder: 40 },

  // Dish sub-category specific fields
  { id: 'f-sushi-pieces', categoryId: 'dish-sushi', key: 'pieces', label: 'Pieces', fieldType: 'number', sortOrder: 10 },
  { id: 'f-sushi-freshness', categoryId: 'dish-sushi', key: 'freshness', label: 'Freshness', fieldType: 'rating', sortOrder: 20 },
  { id: 'f-pizza-style', categoryId: 'dish-pizza', key: 'style', label: 'Style', fieldType: 'text', sortOrder: 10 },
  { id: 'f-pizza-crust', categoryId: 'dish-pizza', key: 'crust', label: 'Crust', fieldType: 'rating', sortOrder: 20 },
  { id: 'f-burger-patty', categoryId: 'dish-burger', key: 'patty_type', label: 'Patty Type', fieldType: 'text', sortOrder: 10 },
  { id: 'f-burger-doneness', categoryId: 'dish-burger', key: 'doneness', label: 'Doneness', fieldType: 'select', options: ['Rare', 'Medium-Rare', 'Medium', 'Well Done'], sortOrder: 20 },
  { id: 'f-mexican-spice', categoryId: 'dish-mexican', key: 'spice_level', label: 'Spice Level', fieldType: 'rating', sortOrder: 10 },
  { id: 'f-ramen-broth', categoryId: 'dish-ramen', key: 'broth', label: 'Broth', fieldType: 'text', sortOrder: 10 },
  { id: 'f-ramen-spice', categoryId: 'dish-ramen', key: 'spice_level', label: 'Spice Level', fieldType: 'rating', sortOrder: 20 },

  // Beer
  { id: 'f-beer-brewery', categoryId: 'beer', key: 'brewery', label: 'Brewery', fieldType: 'text', sortOrder: 10 },
  { id: 'f-beer-style', categoryId: 'beer', key: 'style', label: 'Style', fieldType: 'text', sortOrder: 20 },
  { id: 'f-beer-abv', categoryId: 'beer', key: 'abv', label: 'ABV', fieldType: 'number', unit: '%', sortOrder: 30 },
  { id: 'f-beer-serving', categoryId: 'beer', key: 'serving', label: 'Serving', fieldType: 'select', options: ['Draft', 'Bottle', 'Can'], sortOrder: 40 },

  // Wine
  { id: 'f-wine-winery', categoryId: 'wine', key: 'winery', label: 'Winery', fieldType: 'text', sortOrder: 10 },
  { id: 'f-wine-varietal', categoryId: 'wine', key: 'varietal', label: 'Varietal', fieldType: 'text', sortOrder: 20 },
  { id: 'f-wine-vintage', categoryId: 'wine', key: 'vintage', label: 'Vintage', fieldType: 'number', sortOrder: 30 },
  { id: 'f-wine-region', categoryId: 'wine', key: 'region', label: 'Region', fieldType: 'text', sortOrder: 40 },

  // Coffee
  { id: 'f-coffee-roaster', categoryId: 'coffee', key: 'roaster', label: 'Roaster', fieldType: 'text', sortOrder: 10 },
  { id: 'f-coffee-roast', categoryId: 'coffee', key: 'roast_level', label: 'Roast Level', fieldType: 'select', options: ['Light', 'Medium', 'Dark'], sortOrder: 20 },
  { id: 'f-coffee-method', categoryId: 'coffee', key: 'brew_method', label: 'Brew Method', fieldType: 'text', sortOrder: 30 },

  // Drink
  { id: 'f-drink-base', categoryId: 'drink', key: 'base_spirit', label: 'Base / Spirit', fieldType: 'text', sortOrder: 10 },
  { id: 'f-drink-sweetness', categoryId: 'drink', key: 'sweetness', label: 'Sweetness', fieldType: 'select', options: ['Dry', 'Balanced', 'Sweet'], sortOrder: 20 },
  { id: 'f-drink-price', categoryId: 'drink', key: 'price', label: 'Price', fieldType: 'number', unit: 'EUR', sortOrder: 30 },

  // Dessert
  { id: 'f-dessert-sweetness', categoryId: 'dessert', key: 'sweetness', label: 'Sweetness', fieldType: 'select', options: ['Subtle', 'Balanced', 'Rich'], sortOrder: 10 },
  { id: 'f-dessert-price', categoryId: 'dessert', key: 'price', label: 'Price', fieldType: 'number', unit: 'EUR', sortOrder: 20 },
];

const SEED_ORDER_SOURCES: SeedOrderSource[] = [
  { id: SYSTEM_ORDER_SOURCE_IDS.inPerson, name: 'In-Person', sortOrder: 10 },
  { id: SYSTEM_ORDER_SOURCE_IDS.uberEats, name: 'Uber Eats', sortOrder: 20 },
  { id: SYSTEM_ORDER_SOURCE_IDS.glovo, name: 'Glovo', sortOrder: 30 },
  { id: SYSTEM_ORDER_SOURCE_IDS.boltFood, name: 'Bolt Food', sortOrder: 40 },
  { id: SYSTEM_ORDER_SOURCE_IDS.onlineStore, name: 'Online Store', sortOrder: 50 },
  { id: SYSTEM_ORDER_SOURCE_IDS.amazon, name: 'Amazon', sortOrder: 60 },
  { id: SYSTEM_ORDER_SOURCE_IDS.supermarket, name: 'Supermarket', sortOrder: 70 },
  { id: SYSTEM_ORDER_SOURCE_IDS.takeaway, name: 'Takeaway', sortOrder: 80 },
];

export async function seedDefaults(driver: SqlDriver): Promise<void> {
  const now = Date.now();

  await driver.withTransactionAsync(async () => {
    for (const cat of SEED_CATEGORIES) {
      await driver.runAsync(
        `INSERT OR IGNORE INTO categories
          (id, parent_category_id, name, entry_type, icon, is_system, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          cat.id,
          cat.parentCategoryId,
          cat.name,
          cat.entryType,
          cat.icon,
          cat.sortOrder,
          now,
        ],
      );
    }

    for (const field of SEED_FIELDS) {
      await driver.runAsync(
        `INSERT OR IGNORE INTO category_fields
          (id, category_id, key, label, field_type, unit, options_json, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          field.id,
          field.categoryId,
          field.key,
          field.label,
          field.fieldType,
          field.unit ?? null,
          field.options ? JSON.stringify(field.options) : null,
          field.sortOrder,
        ],
      );
    }

    for (const source of SEED_ORDER_SOURCES) {
      await driver.runAsync(
        `INSERT OR IGNORE INTO order_sources (id, name, is_system, sort_order)
         VALUES (?, ?, 1, ?)`,
        [source.id, source.name, source.sortOrder],
      );
    }
  });
}
