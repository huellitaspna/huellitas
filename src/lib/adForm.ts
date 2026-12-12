import { PROVINCES, AD_CATEGORIES } from './directoryData';
import { parseCoordinates } from './maps';
import { isValidE164, normalizePhone } from './validation';

/** Fila tal como la devuelve admin_list_ads. */
export interface AdminAd {
  id: string; business_name: string; category: string; category_name: string; description: string | null; services: string | null;
  address: string; city: string; province: string; postal_code: string; phone_e164: string; whatsapp: boolean; website: string | null;
  latitude: number | null; longitude: number | null; ships_nationwide: boolean; logo_path: string | null; active: boolean;
  valid_until: string; admin_note: string | null; state: 'live' | 'expiring' | 'expired' | 'paused'; days_left: number;
  created_at: string; total_count: number;
}

/** Lo que se envía a admin_save_ad. */
export interface AdPayload {
  business_name: string; category: string; description: string | null; services: string | null; address: string; city: string;
  province: string; postal_code: string; phone_e164: string; whatsapp: boolean; website: string | null;
  latitude: number | null; longitude: number | null; ships_nationwide: boolean; logo_path: string | null; active: boolean;
  valid_until: string; admin_note: string | null;
}

export interface AdFormValues {
  business_name: string; category: string; description: string; services: string; address: string; city: string; province: string;
  postal_code: string; phone: string; whatsapp: boolean; website: string; coordinates: string; ships_nationwide: boolean;
  active: boolean; valid_until: string; admin_note: string;
}

export { AD_FIELD_LABEL } from './adFieldLabels';

const iso = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
export const todayIso = (now: Date = new Date()) => iso(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));

/** Suma meses de calendario (31/01 + 1 mes = 28 o 29/02). */
export function addMonths(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return iso(target);
}

/** Renovar: si ya venció, cuenta desde hoy; si todavía está vigente, desde su fecha de vencimiento. */
export function renewedUntil(validUntil: string, months: number, today: string = todayIso()): string {
  return addMonths(validUntil > today ? validUntil : today, months);
}

export const emptyAdForm = (): AdFormValues => ({
  business_name: '', category: 'chapitas', description: '', services: '', address: '', city: '', province: '', postal_code: '',
  phone: '', whatsapp: true, website: '', coordinates: '', ships_nationwide: false, active: true, valid_until: addMonths(todayIso(), 1), admin_note: '',
});

export function adToForm(a: AdminAd): AdFormValues {
  return {
    business_name: a.business_name, category: a.category, description: a.description ?? '', services: a.services ?? '', address: a.address,
    city: a.city, province: a.province, postal_code: a.postal_code, phone: a.phone_e164, whatsapp: a.whatsapp, website: a.website ?? '',
    coordinates: a.latitude != null && a.longitude != null ? `${a.latitude}, ${a.longitude}` : '', ships_nationwide: a.ships_nationwide,
    active: a.active, valid_until: a.valid_until, admin_note: a.admin_note ?? '',
  };
}

export type AdErrors = Partial<Record<keyof AdFormValues, string>>;

export function validateAdForm(v: AdFormValues): AdErrors {
  const e: AdErrors = {};
  const len = (s: string) => s.trim().length;
  if (len(v.business_name) < 2 || len(v.business_name) > 80) e.business_name = 'Entre 2 y 80 caracteres.';
  if (!AD_CATEGORIES.some((c) => c.slug === v.category)) e.category = 'Elegí una categoría.';
  if (len(v.description) > 300) e.description = 'Máximo 300 caracteres.';
  if (len(v.services) > 200) e.services = 'Máximo 200 caracteres.';
  if (len(v.address) < 3 || len(v.address) > 120) e.address = 'Entre 3 y 120 caracteres.';
  if (len(v.city) < 2 || len(v.city) > 80) e.city = 'Entre 2 y 80 caracteres.';
  if (!(PROVINCES as readonly string[]).includes(v.province)) e.province = 'Elegí una provincia.';
  if (!/^[0-9]{4}$/.test(v.postal_code.trim())) e.postal_code = 'Código postal corto: 4 números (ej. 2000).';
  if (!isValidE164(normalizePhone(v.phone))) e.phone = 'Con código de país, por ejemplo +54 341 555 1234.';
  if (v.website.trim() && !/^https:\/\/\S{3,200}$/.test(v.website.trim())) e.website = 'Debe empezar con https://';
  if (parseCoordinates(v.coordinates) === 'invalid') e.coordinates = 'Escribí latitud y longitud, por ejemplo: -32.9442, -60.6505';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.valid_until)) e.valid_until = 'Elegí una fecha.';
  if (len(v.admin_note) > 500) e.admin_note = 'Máximo 500 caracteres.';
  return e;
}

export function formToPayload(v: AdFormValues, logoPath: string | null): AdPayload {
  const c = parseCoordinates(v.coordinates);
  const coords = c && c !== 'invalid' ? c : null;
  const t = (s: string) => s.trim() || null;
  return {
    business_name: v.business_name.trim(), category: v.category, description: t(v.description), services: t(v.services),
    address: v.address.trim(), city: v.city.trim(), province: v.province, postal_code: v.postal_code.trim(),
    phone_e164: normalizePhone(v.phone), whatsapp: v.whatsapp, website: t(v.website),
    latitude: coords?.lat ?? null, longitude: coords?.lng ?? null, ships_nationwide: v.ships_nationwide,
    logo_path: logoPath, active: v.active, valid_until: v.valid_until, admin_note: t(v.admin_note),
  };
}

/** Para pausar o renovar sin pasar por el formulario: mismo aviso con algún campo distinto. */
export const adToPayload = (a: AdminAd, over: Partial<AdPayload> = {}): AdPayload => ({
  ...formToPayload(adToForm(a), a.logo_path), ...over,
});
