import { Coordinates, parseLocationInput } from './solarCalculator';

export interface LocationEntry {
  name: string;
  region: string;
  lat: number;
  lng: number;
}

export const PRESET_LOCATIONS: LocationEntry[] = [
  { name: 'Santiago', region: 'Chile · Hemisferio Sur', lat: -33.4489, lng: -70.6693 },
  { name: 'Buenos Aires', region: 'Argentina · Hemisferio Sur', lat: -34.6037, lng: -58.3816 },
  { name: 'Ciudad de México', region: 'México · Hemisferio Norte', lat: 19.4326, lng: -99.1332 },
  { name: 'Madrid', region: 'España · Hemisferio Norte', lat: 40.4168, lng: -3.7038 },
  { name: 'Bogotá', region: 'Colombia · Zona Ecuatorial', lat: 4.711, lng: -74.0721 },
  { name: 'Lima', region: 'Perú · Hemisferio Sur', lat: -12.0464, lng: -77.0428 },
];

export interface GeocodeResult {
  displayName: string;
  shortName: string;
  lat: number;
  lng: number;
}

export async function searchPlaceOrCoordinates(
  query: string,
  signal?: AbortSignal
): Promise<{ results: GeocodeResult[]; parsedDirect: Coordinates | null }> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { results: [], parsedDirect: null };
  }

  // First check if the user pasted coordinates or a Maps URL directly
  const parsedDirect = parseLocationInput(trimmed);
  if (parsedDirect) {
    return {
      parsedDirect,
      results: [
        {
          displayName: `Coordenadas exactas (${parsedDirect.lat.toFixed(5)}, ${parsedDirect.lng.toFixed(5)})`,
          shortName: `${parsedDirect.lat.toFixed(4)}, ${parsedDirect.lng.toFixed(4)}`,
          lat: parsedDirect.lat,
          lng: parsedDirect.lng,
        },
      ],
    };
  }

  // Otherwise query OpenStreetMap Nominatim for real address / city geocoding
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', trimmed);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('limit', '5');
  url.searchParams.set('accept-language', 'es');

  const response = await fetch(url.toString(), {
    signal,
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error('No se pudo consultar el servicio de geocodificación.');
  }

  const data = (await response.json()) as Array<{
    display_name?: string;
    lat?: string;
    lon?: string;
    name?: string;
  }>;

  const results: GeocodeResult[] = data
    .map((item) => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
      const displayName = item.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      const parts = displayName.split(',').map((s) => s.trim());
      const shortName = parts.slice(0, 2).join(', ') || displayName;
      return {
        displayName,
        shortName,
        lat: Number(lat.toFixed(5)),
        lng: Number(lng.toFixed(5)),
      };
    })
    .filter((v): v is GeocodeResult => v !== null);

  return { results, parsedDirect: null };
}

export async function reverseGeocode(
  lat: number,
  lng: number,
  signal?: AbortSignal
): Promise<string | null> {
  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('lat', String(lat));
    url.searchParams.set('lon', String(lng));
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('zoom', '14');
    url.searchParams.set('accept-language', 'es');

    const response = await fetch(url.toString(), {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      address?: {
        road?: string;
        suburb?: string;
        city?: string;
        town?: string;
        village?: string;
        country?: string;
      };
      display_name?: string;
    };
    const addr = data.address;
    if (addr) {
      const locality = addr.city || addr.town || addr.village || addr.suburb || addr.road;
      if (locality && addr.country) return `${locality}, ${addr.country}`;
      if (locality) return locality;
    }
    if (data.display_name) {
      return data.display_name.split(',').slice(0, 2).join(', ');
    }
    return null;
  } catch {
    return null;
  }
}
