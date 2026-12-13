import {
  clearPlaceSearchCache,
  mapOsmToPlaceType,
  parsePhotonResponse,
  searchPlacesOnline,
} from './place-search';

describe('place-search', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearPlaceSearchCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('maps OpenStreetMap tags to Foodie PlaceTypes', () => {
    expect(mapOsmToPlaceType('amenity', 'restaurant')).toBe('restaurant');
    expect(mapOsmToPlaceType('amenity', 'bar')).toBe('bar');
    expect(mapOsmToPlaceType('amenity', 'pub')).toBe('bar');
    expect(mapOsmToPlaceType('amenity', 'cafe')).toBe('cafe');
    expect(mapOsmToPlaceType('shop', 'bakery')).toBe('bakery');
    expect(mapOsmToPlaceType('shop', 'wine')).toBe('store');
    expect(mapOsmToPlaceType('shop', 'supermarket')).toBe('store');
    expect(mapOsmToPlaceType(undefined, undefined)).toBe('restaurant');
  });

  it('parses and deduplicates Photon features cleanly', () => {
    const results = parsePhotonResponse({
      features: [
        {
          geometry: { coordinates: [-9.1426, 38.7115] },
          properties: {
            osm_id: 101,
            osm_type: 'N',
            osm_key: 'amenity',
            osm_value: 'bar',
            name: 'Red Frog',
            street: 'Praça da Alegria',
            housenumber: '66B',
            city: 'Lisbon',
            country: 'Portugal',
          },
        },
        {
          // Duplicate name + address + city should be filtered out
          geometry: { coordinates: [-9.1426, 38.7115] },
          properties: {
            osm_id: 102,
            osm_type: 'W',
            osm_key: 'amenity',
            osm_value: 'bar',
            name: 'Red Frog',
            street: 'Praça da Alegria',
            housenumber: '66B',
            city: 'Lisbon',
            country: 'Portugal',
          },
        },
        {
          // Missing coordinates should be ignored
          geometry: {},
          properties: { name: 'Broken Entry' },
        },
      ],
    });

    expect(results).toHaveLength(1);
    expect(results[0]).toEqual({
      id: 'photon-N-101',
      name: 'Red Frog',
      placeType: 'bar',
      address: 'Praça da Alegria 66B',
      city: 'Lisbon',
      country: 'Portugal',
      latitude: 38.7115,
      longitude: -9.1426,
      subtitle: 'Praça da Alegria 66B, Lisbon, Portugal',
    });
  });

  it('skips queries shorter than 3 characters', async () => {
    const mockFetch = jest.fn();
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const results = await searchPlacesOnline('ab');
    expect(results).toEqual([]);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('queries Photon with location bias and caches repeated queries', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        features: [
          {
            geometry: { coordinates: [-9.14, 38.71] },
            properties: {
              osm_id: 55,
              osm_key: 'amenity',
              osm_value: 'restaurant',
              name: 'Taberna da Rua das Flores',
              street: 'Rua das Flores',
              housenumber: '103',
              city: 'Lisbon',
            },
          },
        ],
      }),
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const first = await searchPlacesOnline('Taberna', {
      bias: { latitude: 38.7223, longitude: -9.1393 },
    });
    expect(first).toHaveLength(1);
    expect(first[0].name).toBe('Taberna da Rua das Flores');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(String(mockFetch.mock.calls[0][0])).toContain(
      'https://photon.komoot.io/api/?',
    );
    expect(String(mockFetch.mock.calls[0][0])).toContain('lat=38.7223');
    expect(String(mockFetch.mock.calls[0][0])).toContain('lon=-9.1393');

    // Second identical query hits memory cache
    const second = await searchPlacesOnline('  taberna  ', {
      bias: { latitude: 38.7219, longitude: -9.1389 },
    });
    expect(second).toEqual(first);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('falls back to Nominatim when Photon returns an error status', async () => {
    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [
          {
            place_id: 900,
            lat: '38.7102',
            lon: '-9.1401',
            name: 'Cervejaria Ramiro',
            category: 'amenity',
            type: 'restaurant',
            address: {
              road: 'Avenida Almirante Reis',
              house_number: '1',
              city: 'Lisbon',
              country: 'Portugal',
            },
          },
        ],
      });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const results = await searchPlacesOnline('Ramiro');
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(String(mockFetch.mock.calls[1][0])).toContain(
      'nominatim.openstreetmap.org/search',
    );
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      name: 'Cervejaria Ramiro',
      placeType: 'restaurant',
      address: 'Avenida Almirante Reis 1',
      city: 'Lisbon',
    });
  });
});
