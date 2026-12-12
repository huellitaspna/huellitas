export interface Place {
  address: string;
  city: string;
  province: string;
  latitude?: number | null;
  longitude?: number | null;
}

/**
 * Enlace a Google Maps. Con coordenadas apunta al punto exacto; sin ellas busca por dirección.
 * No se incrusta ningún mapa: así la página no carga scripts de terceros.
 */
export function mapsUrl(p: Place): string {
  if (typeof p.latitude === 'number' && typeof p.longitude === 'number') {
    return `https://www.google.com/maps/search/?api=1&query=${p.latitude},${p.longitude}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.address}, ${p.city}, ${p.province}, Argentina`)}`;
}

/** Acepta "-32.9442, -60.6505", "-32.9442 -60.6505", con paréntesis o punto y coma. null = vacío, 'invalid' = no se entiende. */
export function parseCoordinates(input: string): { lat: number; lng: number } | null | 'invalid' {
  const t = input.trim().replace(/[()]/g, '');
  if (!t) return null;
  const parts = t.includes(';') ? t.split(';') : t.includes(',') && (t.match(/,/g) ?? []).length === 1 && t.includes('.') ? t.split(',') : t.split(/[\s,]+/);
  if (parts.length !== 2) return 'invalid';
  const [lat, lng] = parts.map((x) => Number(x.trim().replace(',', '.')));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return 'invalid';
  return { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
}
