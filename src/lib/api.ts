import { supabase } from './supabase';
import { prepareImage } from './image';
import type {
  Animal, AnimalHealth, AnimalInput, AnimalListItem, AnimalPhoto, ContactPhone,
  HealthTextField, NotificationItem, PhoneKind, QrIdentifier, SharedLocation, Species, StatusHistoryItem,
} from '../types';

const BUCKET = 'animal-photos';

/** Lanza el error de Supabase si lo hay; devuelve los datos. */
function check<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data as T;
}

// ---------- Catálogo ----------
export async function listSpecies(): Promise<Species[]> {
  return check(await supabase.from('species').select('*').order('sort_order'));
}

// ---------- Animales ----------
export async function listAnimals(): Promise<AnimalListItem[]> {
  return check(
    await supabase
      .from('animals')
      .select('id,name,status,species:species_id(name_es,species_group),photos:animal_photos(storage_path,is_primary)')
      .order('created_at', { ascending: false }),
  ) as unknown as AnimalListItem[];
}

export async function getAnimal(id: string): Promise<Animal | null> {
  const res = await supabase
    .from('animals')
    .select('*, species:species_id(id,name_es,species_group), photos:animal_photos(*), health:animal_health(*)')
    .eq('id', id)
    .maybeSingle();
  const row = check<Animal & { health: AnimalHealth | AnimalHealth[] | null }>(res);
  if (!row) return null;
  const health = Array.isArray(row.health) ? (row.health[0] ?? null) : row.health;
  return { ...row, health, photos: [...(row.photos ?? [])].sort((a, b) => a.sort_order - b.sort_order) };
}

export async function createAnimal(input: AnimalInput): Promise<string> {
  const row = check<{ id: string }>(await supabase.from('animals').insert(input).select('id').single());
  return row.id;
}

export async function updateAnimal(id: string, input: Partial<AnimalInput>): Promise<void> {
  check(await supabase.from('animals').update(input).eq('id', id));
}

export async function getStatusHistory(animalId: string): Promise<StatusHistoryItem[]> {
  return check(
    await supabase
      .from('animal_status_history')
      .select('id,old_status,new_status,changed_at')
      .eq('animal_id', animalId)
      .order('id', { ascending: false })
      .limit(10),
  );
}

/** Borra primero los archivos (Storage no se limpia por SQL) y luego el registro. */
export async function deleteAnimal(id: string): Promise<void> {
  const photos = check<Pick<AnimalPhoto, 'storage_path'>[]>(
    await supabase.from('animal_photos').select('storage_path').eq('animal_id', id),
  );
  if (photos.length) {
    const rm = await supabase.storage.from(BUCKET).remove(photos.map((p) => p.storage_path));
    if (rm.error) throw rm.error;
  }
  check(await supabase.from('animals').delete().eq('id', id));
}

// ---------- Salud ----------
export type HealthInput = Record<HealthTextField, string | null> & {
  species_details: Record<string, string | boolean | number>;
  is_current: boolean;
};

export async function updateHealth(animalId: string, input: HealthInput): Promise<void> {
  check(await supabase.from('animal_health').update(input).eq('animal_id', animalId));
}

// ---------- Fotografías ----------
export async function uploadAnimalPhoto(
  ownerId: string, animalId: string, file: File, makePrimary: boolean,
): Promise<AnimalPhoto> {
  const blob = await prepareImage(file);
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${ownerId}/${animalId}/${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '3600', upsert: false });
  if (up.error) throw up.error;
  const ins = await supabase
    .from('animal_photos')
    .insert({ animal_id: animalId, storage_path: path, is_primary: makePrimary })
    .select()
    .single();
  if (ins.error) {
    await supabase.storage.from(BUCKET).remove([path]);
    throw ins.error;
  }
  return ins.data as AnimalPhoto;
}

export async function setPrimaryPhoto(animalId: string, photoId: string): Promise<void> {
  // El índice único permite una sola principal: primero se quita la actual.
  check(await supabase.from('animal_photos').update({ is_primary: false }).eq('animal_id', animalId).eq('is_primary', true));
  check(await supabase.from('animal_photos').update({ is_primary: true }).eq('id', photoId));
}

export async function deleteAnimalPhoto(photo: AnimalPhoto, others: AnimalPhoto[]): Promise<void> {
  const rm = await supabase.storage.from(BUCKET).remove([photo.storage_path]);
  if (rm.error) throw rm.error;
  check(await supabase.from('animal_photos').delete().eq('id', photo.id));
  if (photo.is_primary && others.length) await setPrimaryPhoto(photo.animal_id, others[0].id);
}

const urlCache = new Map<string, { url: string; expires: number }>();

/** URL firmada de corta duración (el bucket es privado). */
export async function getPhotoUrl(path: string): Promise<string | null> {
  const hit = urlCache.get(path);
  if (hit && hit.expires > Date.now()) return hit.url;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error || !data) return null;
  urlCache.set(path, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 });
  return data.signedUrl;
}

// ---------- Teléfonos ----------
export async function listPhones(): Promise<ContactPhone[]> {
  return check(await supabase.from('contact_phones').select('id,kind,label,phone_e164,is_whatsapp').order('created_at'));
}

export interface PhoneInput {
  kind: PhoneKind;
  label: string | null;
  phone_e164: string;
  is_whatsapp: boolean;
}

export async function createPhone(input: PhoneInput): Promise<ContactPhone> {
  return check(await supabase.from('contact_phones').insert(input).select('id,kind,label,phone_e164,is_whatsapp').single());
}

export async function updatePhone(id: string, input: PhoneInput): Promise<void> {
  check(await supabase.from('contact_phones').update(input).eq('id', id));
}

export async function deletePhone(id: string): Promise<void> {
  check(await supabase.from('contact_phones').delete().eq('id', id));
}

export async function listPublicPhoneIds(animalId: string): Promise<string[]> {
  const rows = check<{ phone_id: string }[]>(
    await supabase.from('animal_public_phones').select('phone_id').eq('animal_id', animalId),
  );
  return rows.map((r) => r.phone_id);
}

export async function setPublicPhones(animalId: string, phoneIds: string[]): Promise<void> {
  const current = new Set(await listPublicPhoneIds(animalId));
  const next = new Set(phoneIds);
  const toAdd = [...next].filter((x) => !current.has(x));
  const toRemove = [...current].filter((x) => !next.has(x));
  if (toRemove.length)
    check(await supabase.from('animal_public_phones').delete().eq('animal_id', animalId).in('phone_id', toRemove));
  if (toAdd.length)
    check(await supabase.from('animal_public_phones').insert(toAdd.map((phone_id, i) => ({ animal_id: animalId, phone_id, sort_order: i }))));
}

// ---------- Cuenta ----------
export async function updateProfileName(userId: string, fullName: string): Promise<void> {
  check(await supabase.from('profiles').update({ full_name: fullName }).eq('id', userId));
}

// ---------- Código QR ----------
export async function getActiveQr(animalId: string): Promise<QrIdentifier | null> {
  const res = await supabase
    .from('qr_identifiers')
    .select('id,animal_id,public_code,status,created_at')
    .eq('animal_id', animalId)
    .eq('status', 'active')
    .maybeSingle();
  return check<QrIdentifier | null>(res);
}

/** Inutiliza el QR actual y crea uno nuevo (la ficha y sus datos se conservan). */
export async function replaceQr(animalId: string, reason: string): Promise<string> {
  return check<string>(await supabase.rpc('replace_my_qr', { p_animal_id: animalId, p_reason: reason }));
}

export async function countScansSince(animalId: string, sinceIso: string): Promise<number> {
  const res = await supabase
    .from('scan_events')
    .select('id', { count: 'exact', head: true })
    .eq('animal_id', animalId)
    .gte('scanned_at', sinceIso);
  if (res.error) throw res.error;
  return res.count ?? 0;
}

// ---------- Ubicaciones recibidas y avisos ----------
const LOCATION_COLS = 'id,animal_id,kind,latitude,longitude,accuracy_m,manual_text,shared_at,read_at';

export async function listLocations(animalId: string): Promise<SharedLocation[]> {
  return check(await supabase.from('shared_locations').select(LOCATION_COLS).eq('animal_id', animalId).order('shared_at', { ascending: false }).limit(50));
}

export async function markAnimalLocationsRead(animalId: string): Promise<void> {
  const now = new Date().toISOString();
  check(await supabase.from('shared_locations').update({ read_at: now }).eq('animal_id', animalId).is('read_at', null));
  check(await supabase.from('notifications').update({ read_at: now }).eq('payload->>animal_id', animalId).is('read_at', null));
}

export async function deleteLocation(id: string): Promise<void> {
  check(await supabase.from('shared_locations').delete().eq('id', id));
}

export async function listNotifications(): Promise<NotificationItem[]> {
  return check(await supabase.from('notifications').select('id,type,payload,read_at,created_at').order('created_at', { ascending: false }).limit(50));
}

export async function countUnreadNotifications(): Promise<number> {
  const res = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null);
  if (res.error) throw res.error;
  return res.count ?? 0;
}

export async function markAllNotificationsRead(): Promise<void> {
  check(await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null));
}

// ---------- Soporte (lado del usuario) ----------
export interface MyTicket {
  id: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'closed';
  admin_note: string | null;
  created_at: string;
}

export async function listMyTickets(): Promise<MyTicket[]> {
  return check(await supabase.from('support_tickets').select('id,subject,message,status,admin_note,created_at').order('created_at', { ascending: false }).limit(50));
}

export async function createTicket(subject: string, message: string): Promise<void> {
  check(await supabase.from('support_tickets').insert({ subject, message }));
}

// ---------- Parámetros del sistema ----------
export async function getSettingInt(key: string, fallback: number): Promise<number> {
  const res = await supabase.from('app_settings').select('value').eq('key', key).maybeSingle();
  const v = Number((res.data as { value: unknown } | null)?.value);
  return Number.isInteger(v) && v > 0 ? v : fallback;
}
