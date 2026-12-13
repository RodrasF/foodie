import { createFoodieRepositories, initializeFoodieDatabase } from '../index';
import { createInMemorySqlDriver, type TestSqlDriver } from '../test-driver';

describe('category repository', () => {
  let driver: TestSqlDriver;

  beforeEach(async () => {
    driver = createInMemorySqlDriver();
    await initializeFoodieDatabase(driver);
  });

  afterEach(() => {
    driver.close();
  });

  it('inherits parent category fields and appends sub-category specific fields', async () => {
    const { categories } = createFoodieRepositories(driver);
    const sushiFields = await categories.getEffectiveFields('dish-sushi');

    expect(sushiFields.map((f) => f.key)).toEqual([
      'price',
      'portion',
      'course',
      'dietary',
      'pieces',
      'freshness',
    ]);

    const priceField = sushiFields.find((f) => f.key === 'price');
    const piecesField = sushiFields.find((f) => f.key === 'pieces');

    expect(priceField?.inheritedFromCategoryName).toBe('Dish');
    expect(piecesField?.inheritedFromCategoryName).toBeNull();
  });

  it('enforces a maximum hierarchy depth of two levels and matching entry types', async () => {
    const { categories } = createFoodieRepositories(driver);

    // Cannot nest a 3rd level under Dish -> Sushi
    await expect(
      categories.create({
        name: 'Omakase',
        entryType: 'item',
        parentCategoryId: 'dish-sushi',
      }),
    ).rejects.toThrow(/maximum of two levels/i);

    // Cannot nest a place category under an item parent
    await expect(
      categories.create({
        name: 'Sushi Bar',
        entryType: 'place',
        parentCategoryId: 'dish',
      }),
    ).rejects.toThrow(/must match parent/i);
  });

  it('enforces sibling uniqueness case-insensitively and protects system categories', async () => {
    const { categories } = createFoodieRepositories(driver);

    await expect(
      categories.create({
        name: 'sushi',
        entryType: 'item',
        parentCategoryId: 'dish',
      }),
    ).rejects.toThrow();

    await expect(categories.delete('dish')).rejects.toThrow(
      /System categories cannot be deleted/i,
    );

    const custom = await categories.create({
      name: 'Korean',
      entryType: 'item',
      parentCategoryId: 'dish',
    });
    const customField = await categories.createField({
      categoryId: custom.id,
      key: 'fermentation',
      label: 'Fermentation',
      fieldType: 'text',
    });

    const fields = await categories.getEffectiveFields(custom.id);
    expect(fields.map((f) => f.key)).toContain(customField.key);

    await categories.delete(custom.id);
    expect(await categories.getById(custom.id)).toBeNull();
  });
});
