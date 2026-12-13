import type { PlaceType } from '@/db';
import type { LocationCoordinates } from '@/utils/location';

export interface PlaceSearchSuggestion {
  id: string;
  name: string;
  placeType: PlaceType;
  address: string | null;
  city: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
  subtitle: string;
}

export interface PlaceSearchOptions {
  bias?: LocationCoordinates | null;
  limit?: number;
  signal?: AbortSignal;
}

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    osm_id?: number;
    osm_type?: string;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    town?: string;
    village?: string;
    district?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

interface NominatimSearchResult {
  place_id?: number;
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  display_name?: string;
  category?: string;
  type?: string;
  address?: {
    road?: string;
    house_number?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    country?: string;
  };
}

const MAX_CACHE_ENTRIES = 30;
const DEFAULT_LIMIT = 6;
const USER_AGENT = 'FoodieAndroidApp/1.0 (personal food journal)';

const searchCache = new Map<string, PlaceSearchSuggestion[]>();

export function clearPlaceSearchCache(): void {
  searchCache.clear();
}

export function mapOsmToPlaceType(
  osmKey?: string | null,
  osmValue?: string | null,
): PlaceType {
  const key = (osmKey ?? '').toLowerCase();
  const value = (osmValue ?? '').toLowerCase();

  if (
    value === 'bar' ||
    value === 'pub' ||
    value === 'biergarten' ||
    value === 'nightclub' ||
    value === 'brewery'
  ) {
    return 'bar';
  }

  if (
    value === 'cafe' ||
    value === 'coffee_shop' ||
    value === 'coffee' ||
    value === 'tea' ||
    value === 'ice_cream'
  ) {
    return 'cafe';
  }

  if (
    value === 'bakery' ||
    value === 'pastry' ||
    value === 'confectionery' ||
    value === 'patisserie'
  ) {
    return 'bakery';
  }

  if (
    key === 'shop' ||
    value === 'supermarket' ||
    value === 'convenience' ||
    value === 'alcohol' ||
    value === 'wine' ||
    value === 'beverages' ||
    value === 'deli' ||
    value === 'greengrocer' ||
    value === 'butcher' ||
    value === 'cheese' ||
    value === 'chocolate' ||
    value === 'department_store' ||
    value === 'mall' ||
    value === 'marketplace'
  ) {
    return 'store';
  }

  return 'restaurant';
}

function buildSubtitle(parts: (string | null | undefined)[]): string {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const part of parts) {
    const trimmed = part?.trim();
    if (!trimmed) {
      continue;
    }
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) {
      continue;
    }
    seen.add(lower);
    unique.push(trimmed);
  }
  return unique.join(', ');
}

function deduplicateSuggestions(
  items: PlaceSearchSuggestion[],
  limit: number,
): PlaceSearchSuggestion[] {
  const seen = new Set<string>();
  const deduped: PlaceSearchSuggestion[] = [];

  for (const item of items) {
    const key = `${item.name.toLowerCase()}|${(item.address ?? '').toLowerCase()}|${(item.city ?? '').toLowerCase()}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    deduped.push(item);
    if (deduped.length >= limit) {
      break;
    }
  }
  return deduped;
}

export function parsePhotonResponse(
  data: PhotonResponse,
  limit = DEFAULT_LIMIT,
): PlaceSearchSuggestion[] {
  const features = data.features ?? [];
  const parsed: PlaceSearchSuggestion[] = [];

  for (let i = 0; i < features.length; i++) {
    const feature = features[i];
    const props = feature.properties;
    const coords = feature.geometry?.coordinates;
    if (!props || !coords || coords.length < 2) {
      continue;
    }

    const [longitude, latitude] = coords;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      continue;
    }

    const streetLine = props.street
      ? props.housenumber
        ? `${props.street} ${props.housenumber}`
        : props.street
      : null;
    const name = (props.name ?? streetLine ?? '').trim();
    if (!name) {
      continue;
    }

    const city =
      props.city ??
      props.town ??
      props.village ??
      props.district ??
      props.county ??
      null;
    const country = props.country ?? null;
    const address =
      streetLine && streetLine.toLowerCase() !== name.toLowerCase()
        ? streetLine
        : null;

    const subtitle = buildSubtitle([address, city, country]);
    const id = props.osm_id
      ? `photon-${props.osm_type ?? 'n'}-${props.osm_id}`
      : `photon-${i}-${latitude.toFixed(5)}-${longitude.toFixed(5)}`;

    parsed.push({
      id,
      name,
      placeType: mapOsmToPlaceType(props.osm_key, props.osm_value),
      address,
      city,
      country,
      latitude,
      longitude,
      subtitle,
    });
  }

  return deduplicateSuggestions(parsed, limit);
}

export function parseNominatimSearchResponse(
  data: NominatimSearchResult[],
  limit = DEFAULT_LIMIT,
): PlaceSearchSuggestion[] {
  const parsed: PlaceSearchSuggestion[] = [];

  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    const latitude = Number(item.lat);
    const longitude = Number(item.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      continue;
    }

    const fallbackName = item.display_name
      ? item.display_name.split(',')[0].trim()
      : '';
    const name = (item.name ?? fallbackName).trim();
    if (!name) {
      continue;
    }

    const addr = item.address;
    const streetLine = addr?.road
      ? addr.house_number
        ? `${addr.road} ${addr.house_number}`
        : addr.road
      : null;
    const address =
      streetLine && streetLine.toLowerCase() !== name.toLowerCase()
        ? streetLine
        : null;
    const city =
      addr?.city ??
      addr?.town ??
      addr?.village ??
      addr?.municipality ??
      addr?.county ??
      null;
    const country = addr?.country ?? null;

    parsed.push({
      id: item.place_id
        ? `nom-${item.place_id}`
        : `nom-${i}-${latitude.toFixed(5)}-${longitude.toFixed(5)}`,
      name,
      placeType: mapOsmToPlaceType(item.category, item.type),
      address,
      city,
      country,
      latitude,
      longitude,
      subtitle: buildSubtitle([address, city, country]),
    });
  }

  return deduplicateSuggestions(parsed, limit);
}

function buildCacheKey(query: string, bias?: LocationCoordinates | null): string {
  const normalized = query.trim().toLowerCase();
  if (!bias) {
    return `${normalized}|none`;
  }
  // Bucket coordinates to ~1km precision so tiny GPS drift still hits cache
  return `${normalized}|${bias.latitude.toFixed(2)},${bias.longitude.toFixed(2)}`;
}

function rememberCache(key: string, value: PlaceSearchSuggestion[]): void {
  if (searchCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey !== undefined) {
      searchCache.delete(oldestKey);
    }
  }
  searchCache.set(key, value);
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'AbortError' || /abort/i.test(error.message))
  );
}

/**
 * Queries OpenStreetMap Photon (free, open-source search-as-you-type API)
 * with optional GPS location biasing, falling back to Nominatim if Photon fails.
 */
export async function searchPlacesOnline(
  rawQuery: string,
  options: PlaceSearchOptions = {},
): Promise<PlaceSearchSuggestion[]> {
  const query = rawQuery.trim();
  if (query.length < 3) {
    return [];
  }

  const limit = options.limit ?? DEFAULT_LIMIT;
  const cacheKey = buildCacheKey(query, options.bias);
  const cached = searchCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const photonParams = new URLSearchParams({
    q: query,
    limit: String(limit + 2),
  });
  if (options.bias) {
    photonParams.set('lat', String(options.bias.latitude));
    photonParams.set('lon', String(options.bias.longitude));
  }

  try {
    const photonRes = await fetch(
      `https://photon.komoot.io/api/?${photonParams.toString()}`,
      {
        headers: {
          'User-Agent': USER_AGENT,
        },
        signal: options.signal,
      },
    );

    if (photonRes.ok) {
      const json = (await photonRes.json()) as PhotonResponse;
      const results = parsePhotonResponse(json, limit);
      rememberCache(cacheKey, results);
      return results;
    }
  } catch (err) {
    if (isAbortError(err)) {
      throw err;
    }
    // Fall through to Nominatim fallback
  }

  const nomParams = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    limit: String(limit),
    q: query,
  });

  const nomRes = await fetch(
    `https://nominatim.openstreetmap.org/search?${nomParams.toString()}`,
    {
      headers: {
        'User-Agent': USER_AGENT,
      },
      signal: options.signal,
    },
  );

  if (!nomRes.ok) {
    throw new Error('Could not reach map search service');
  }

  const nomJson = (await nomRes.json()) as NominatimSearchResult[];
  const results = parseNominatimSearchResponse(nomJson, limit);
  rememberCache(cacheKey, results);
  return results;
}
