import * as Location from 'expo-location';

export interface LocationCoordinates {
  latitude: number;
  longitude: number;
}

export interface ResolvedLocation extends LocationCoordinates {
  address: string | null;
  city: string | null;
}

/**
 * Returns the device's last known coordinates ONLY if foreground location
 * permission has already been granted. Never prompts the user.
 */
export async function getOptionalLocationBias(): Promise<LocationCoordinates | null> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      return null;
    }
    const lastKnown = await Location.getLastKnownPositionAsync();
    if (!lastKnown) {
      return null;
    }
    return {
      latitude: lastKnown.coords.latitude,
      longitude: lastKnown.coords.longitude,
    };
  } catch {
    return null;
  }
}

interface NominatimResponse {
  display_name?: string;
  address?: {
    road?: string;
    house_number?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
  };
}

export function parseNominatimAddress(data: NominatimResponse): {
  address: string | null;
  city: string | null;
} {
  const addr = data.address;
  const city =
    addr?.city ?? addr?.town ?? addr?.village ?? addr?.municipality ?? null;

  if (addr?.road) {
    const street = addr.house_number
      ? `${addr.road} ${addr.house_number}`
      : addr.road;
    return { address: street, city };
  }

  return {
    address: data.display_name ? data.display_name.split(',')[0].trim() : null,
    city,
  };
}

/**
 * Captures current GPS coordinates and attempts free OpenStreetMap Nominatim
 * reverse-geocoding when online. Falls back cleanly to coordinates-only if offline.
 */
export async function captureCurrentLocation(): Promise<ResolvedLocation> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    throw new Error('Location permission was not granted');
  }

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  const { latitude, longitude } = position.coords;

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      String(latitude),
    )}&lon=${encodeURIComponent(String(longitude))}`;

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'FoodieAndroidApp/1.0 (personal food journal)',
      },
    });

    if (response.ok) {
      const json = (await response.json()) as NominatimResponse;
      const parsed = parseNominatimAddress(json);
      return {
        latitude,
        longitude,
        address: parsed.address,
        city: parsed.city,
      };
    }
  } catch {
    // Offline or Nominatim unavailable: keep coordinates and allow manual address entry
  }

  return {
    latitude,
    longitude,
    address: null,
    city: null,
  };
}
