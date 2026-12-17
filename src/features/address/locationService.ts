import * as Location from 'expo-location';
import { Platform } from 'react-native';

export interface DetectedAddress {
  street: string;
  city: string;
  pincode: string;
  formattedSummary: string;
}

export type LocationDetectResult =
  | { ok: true; address: DetectedAddress }
  | {
      ok: false;
      reason: 'permission_denied' | 'services_disabled' | 'lookup_failed';
      error: string;
    };

function uniqueNonEmpty(parts: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of parts) {
    const val = raw?.trim();
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(val);
  }
  return out;
}

function normalizePincode(raw?: string | null): string {
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 6 ? digits.slice(0, 6) : digits;
}

function looksLikePlusCode(text?: string | null): boolean {
  if (!text) return false;
  return /^[A-Z0-9]{4,}\+[A-Z0-9]{2,}$/i.test(text.trim());
}

async function fetchNominatimFallback(
  latitude: number,
  longitude: number
): Promise<Partial<DetectedAddress> | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&addressdetails=1`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'RuhaniSouqApp/1.0',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      address?: {
        house_number?: string;
        road?: string;
        neighbourhood?: string;
        suburb?: string;
        village?: string;
        town?: string;
        city?: string;
        state_district?: string;
        state?: string;
        postcode?: string;
      };
    };
    const addr = data.address;
    if (!addr) return null;

    const streetParts = uniqueNonEmpty([
      addr.house_number,
      addr.road,
      addr.neighbourhood,
      addr.suburb,
    ]);
    const cityParts = uniqueNonEmpty([
      addr.city || addr.town || addr.village || addr.state_district,
      addr.state,
    ]);
    return {
      street: streetParts.join(', '),
      city: cityParts.join(', '),
      pincode: normalizePincode(addr.postcode),
    };
  } catch {
    return null;
  }
}

/**
 * Requests foreground location access, ensures device GPS is active,
 * reads current coordinates, and reverse-geocodes into street, city, and pincode.
 */
export async function detectCurrentAddress(): Promise<LocationDetectResult> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      return {
        ok: false,
        reason: 'permission_denied',
        error:
          'Location permission is required to auto-fill your address and pincode.',
      };
    }

    let servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled && Platform.OS === 'android') {
      try {
        await Location.enableNetworkProviderAsync();
        servicesEnabled = await Location.hasServicesEnabledAsync();
      } catch {
        servicesEnabled = false;
      }
    }

    if (!servicesEnabled) {
      return {
        ok: false,
        reason: 'services_disabled',
        error:
          'Device location is turned off. Please turn on GPS / Location Services to auto-fill your address.',
      };
    }

    let position: Location.LocationObject | null = null;
    try {
      position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
    } catch {
      position = await Location.getLastKnownPositionAsync({
        maxAge: 120000,
      });
    }

    if (!position) {
      return {
        ok: false,
        reason: 'lookup_failed',
        error:
          'Unable to detect GPS coordinates right now. Please move near a window or enter manually.',
      };
    }

    const { latitude, longitude } = position.coords;

    let street = '';
    let city = '';
    let pincode = '';

    if (Platform.OS !== 'web') {
      try {
        const nativeResults = await Location.reverseGeocodeAsync({
          latitude,
          longitude,
        });
        const first = nativeResults?.[0];
        if (first) {
          const cleanName = looksLikePlusCode(first.name) ? null : first.name;
          const streetParts = uniqueNonEmpty([
            first.streetNumber,
            cleanName,
            first.street,
            first.district,
          ]);
          const cityParts = uniqueNonEmpty([
            first.city || first.subregion,
            first.region,
          ]);
          street = streetParts.join(', ');
          city = cityParts.join(', ');
          pincode = normalizePincode(first.postalCode);
        }
      } catch {
        // Native geocoder unavailable on some devices; fall through to Nominatim
      }
    }

    if (!pincode || !street || !city) {
      const osm = await fetchNominatimFallback(latitude, longitude);
      if (osm) {
        if (!street && osm.street) street = osm.street;
        if (!city && osm.city) city = osm.city;
        if (!pincode && osm.pincode) pincode = osm.pincode;
      }
    }

    if (!street && !city && !pincode) {
      return {
        ok: false,
        reason: 'lookup_failed',
        error: 'Could not resolve street or pincode for your location.',
      };
    }

    const summary = uniqueNonEmpty([street, city, pincode]).join(', ');
    return {
      ok: true,
      address: {
        street,
        city,
        pincode,
        formattedSummary: summary,
      },
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to fetch current location.';
    return {
      ok: false,
      reason: 'lookup_failed',
      error: message,
    };
  }
}
