import type { PlaceType, ReviewSortBy } from '@/db';

export function formatRating(rating: number): string {
  return rating.toFixed(1);
}

export function formatShortDate(epochMs: number): string {
  return new Date(epochMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatCategoryTrail(
  categoryName: string,
  parentCategoryName: string | null,
): string {
  return parentCategoryName
    ? `${parentCategoryName} > ${categoryName}`
    : categoryName;
}

export function formatPlaceTypeLabel(placeType: PlaceType): string {
  switch (placeType) {
    case 'restaurant':
      return 'Restaurant';
    case 'bar':
      return 'Bar';
    case 'cafe':
      return 'Cafe';
    case 'bakery':
      return 'Bakery';
    case 'store':
      return 'Store';
    case 'online_store':
      return 'Online Store';
    case 'other':
    default:
      return 'Place';
  }
}

export function formatSortLabel(sortBy: ReviewSortBy): string {
  switch (sortBy) {
    case 'rating_desc':
      return 'Highest rated';
    case 'updated_desc':
      return 'Recently updated';
    case 'title_asc':
      return 'Name (A-Z)';
    case 'created_desc':
    default:
      return 'Most recent';
  }
}

export function normalizeWebsiteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function formatDisplayHost(url: string): string {
  try {
    const parsed = new URL(normalizeWebsiteUrl(url));
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}
