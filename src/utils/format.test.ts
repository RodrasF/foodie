import {
  formatCategoryTrail,
  formatDisplayHost,
  formatPlaceTypeLabel,
  formatRating,
  formatSortLabel,
  normalizeWebsiteUrl,
} from './format';

describe('format utilities', () => {
  it('formats ratings with one decimal place', () => {
    expect(formatRating(4.5)).toBe('4.5');
    expect(formatRating(5)).toBe('5.0');
  });

  it('formats category hierarchy trails cleanly', () => {
    expect(formatCategoryTrail('Sushi', 'Dish')).toBe('Dish > Sushi');
    expect(formatCategoryTrail('Beer', null)).toBe('Beer');
  });

  it('formats place types and sort labels', () => {
    expect(formatPlaceTypeLabel('online_store')).toBe('Online Store');
    expect(formatPlaceTypeLabel('bar')).toBe('Bar');
    expect(formatSortLabel('rating_desc')).toBe('Highest rated');
    expect(formatSortLabel('title_asc')).toBe('Name (A-Z)');
  });

  it('normalizes website URLs and extracts clean hostnames', () => {
    expect(normalizeWebsiteUrl('beerwulf.com')).toBe('https://beerwulf.com');
    expect(normalizeWebsiteUrl('https://www.beerwulf.com/en')).toBe(
      'https://www.beerwulf.com/en',
    );
    expect(formatDisplayHost('https://www.beerwulf.com/en')).toBe('beerwulf.com');
  });
});
