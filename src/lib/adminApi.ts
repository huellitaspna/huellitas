import { supabase } from './supabase';
import type { AnimalStatus } from '../types';
import { prepareImage } from './image';
import type { AdPayload, AdminAd } from './adForm';

/** Llama a una función de la base. Todas verifican el rol de administrador por dentro. */
async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

// ---------- Métricas ----------
export interface AdminStats {
  generated_at: string;
  users: { total: number; new_7d: number; new_30d: number; suspended: number };
  animals: { total: number; new_7d: number; new_30d: number; by_status: Partial<Record<AnimalStatus, number>>; by_species: { name: string; count: number }[] };
  lost: { now: number; declared_7d: number; declared_30d: number };
  /** Declarado por el responsable al pasar de "perdido" a "activo" o "encontrado". No está verificado. */
  reunions_declared: { d7: number; d30: number; total: number };
  qr: { active: number; replaced: number; suspended: number };
  activity: { scans_7d: number; scans_30d: number; locations_7d: number; locations_30d: number };
  operations: { open_tickets: number; errors_24h: number; errors_7d: number };
  series: { days: string[]; new_animals: number[]; lost_declared: number[]; scans: number[] };
}
export const adminStats = () => rpc<AdminStats>('admin_stats');

// ---------- Usuarios ----------
export interface AdminUser {
  id: string; full_name: string; email: string; account_status: 'active' | 'suspended'; is_admin: boolean;
  animals_count: number; created_at: string; last_sign_in_at: string | null; total_count: number;
}
export const listUsers = (search: string, limit: number, offset: number) =>
  rpc<AdminUser[]>('admin_list_users', { p_search: search.trim() || null, p_limit: limit, p_offset: offset });
export const setAccountStatus = (userId: string, status: 'active' | 'suspended', reason: string) =>
  rpc<void>('admin_set_account_status', { p_user_id: userId, p_status: status, p_reason: reason });

// ---------- Códigos QR ----------
export type QrStatus = 'active' | 'suspended' | 'replaced';
export interface AdminQr {
  id: string; code_hint: string; status: QrStatus; status_reason: string | null; created_at: string; suspended_at: string | null;
  animal_status: AnimalStatus; species: string; owner_id: string; owner_name: string; scans_30d: number; locations_30d: number; total_count: number;
}
export const listQr = (status: QrStatus | '', limit: number, offset: number) =>
  rpc<AdminQr[]>('admin_list_qr', { p_status: status || null, p_limit: limit, p_offset: offset });
export const suspendQr = (id: string, reason: string) => rpc<void>('admin_suspend_qr', { p_qr_id: id, p_reason: reason });
export const restoreQr = (id: string, reason: string) => rpc<void>('admin_restore_qr', { p_qr_id: id, p_reason: reason });

// ---------- Soporte ----------
export type TicketStatus = 'open' | 'in_progress' | 'closed';
export interface AdminTicket {
  id: string; user_id: string; user_name: string; user_email: string; subject: string; message: string;
  status: TicketStatus; admin_note: string | null; created_at: string; updated_at: string; total_count: number;
}
export const listTickets = (status: TicketStatus | '', limit: number, offset: number) =>
  rpc<AdminTicket[]>('admin_list_tickets', { p_status: status || null, p_limit: limit, p_offset: offset });
/** note = null no modifica la respuesta anterior. */
export const updateTicket = (id: string, status: TicketStatus, note: string | null) =>
  rpc<void>('admin_update_ticket', { p_ticket_id: id, p_status: status, p_note: note });

// ---------- Auditoría ----------
export interface AuditRow {
  id: number; admin_id: string; admin_email: string | null; action: string; target_type: string | null;
  target_id: string | null; detail: Record<string, unknown>; created_at: string; total_count: number;
}
export const listAudit = (action: string, limit: number, offset: number) =>
  rpc<AuditRow[]>('admin_list_audit', { p_action: action || null, p_limit: limit, p_offset: offset });

export const AUDIT_LABEL: Record<string, string> = {
  'account.suspend': 'Suspendió una cuenta',
  'account.reactivate': 'Reactivó una cuenta',
  'qr.suspend': 'Suspendió un código QR',
  'qr.restore': 'Restauró un código QR',
  'ticket.update': 'Actualizó una solicitud de soporte',
  'setting.update': 'Cambió un parámetro',
  'ad.create': 'Creó un aviso de la guía',
  'ad.update': 'Editó un aviso de la guía',
  'ad.delete': 'Eliminó un aviso de la guía',
};

// ---------- Errores del sistema (lectura directa: la política solo lo permite a administradores) ----------
export interface ErrorRow { id: number; occurred_at: string; source: string; message: string }
export async function listErrors(source: string, limit: number, offset: number): Promise<{ rows: ErrorRow[]; total: number }> {
  let q = supabase.from('error_logs').select('id,occurred_at,source,message', { count: 'exact' }).order('occurred_at', { ascending: false }).range(offset, offset + limit - 1);
  if (source) q = q.eq('source', source);
  const { data, error, count } = await q;
  if (error) throw error;
  return { rows: (data ?? []) as ErrorRow[], total: count ?? 0 };
}

// ---------- Parámetros ----------
/** Debe coincidir con los límites de admin_update_setting() en la base (una prueba lo verifica). */
export const SETTING_META: Record<string, { label: string; unit: string; min: number; max: number; warn?: string }> = {
  max_animals_per_user: { label: 'Máximo de mascotas por cuenta', unit: 'mascotas', min: 1, max: 1000 },
  max_photos_per_animal: { label: 'Máximo de fotos por mascota', unit: 'fotos', min: 1, max: 20 },
  max_phones_per_user: { label: 'Máximo de teléfonos por cuenta', unit: 'teléfonos', min: 1, max: 20 },
  max_open_tickets: { label: 'Solicitudes de soporte abiertas por persona', unit: 'solicitudes', min: 1, max: 50 },
  scan_retention_days: { label: 'Conservación de los escaneos', unit: 'días', min: 7, max: 730, warn: 'Al reducirlo, los escaneos más viejos se borran en la próxima limpieza diaria.' },
  location_retention_days: { label: 'Conservación de las ubicaciones compartidas', unit: 'días', min: 7, max: 730, warn: 'Al reducirlo, las ubicaciones más viejas se borran en la próxima limpieza diaria.' },
  error_retention_days: { label: 'Conservación de los registros de errores', unit: 'días', min: 7, max: 365, warn: 'Al reducirlo, los errores más viejos se borran en la próxima limpieza diaria.' },
};
export interface SettingRow { key: string; value: number; updated_at: string }
export async function listSettings(): Promise<SettingRow[]> {
  const { data, error } = await supabase.from('app_settings').select('key,value,updated_at').order('key');
  if (error) throw error;
  return ((data ?? []) as { key: string; value: unknown; updated_at: string }[])
    .filter((r) => r.key in SETTING_META).map((r) => ({ key: r.key, value: Number(r.value), updated_at: r.updated_at }));
}
export const updateSetting = (key: string, value: number) => rpc<void>('admin_update_setting', { p_key: key, p_value: value });

// ---------- Guía de servicios ----------
export type AdState = 'active' | 'expiring' | 'expired' | 'paused';
export const listAds = (state: AdState | '', category: string, search: string, limit: number, offset: number) =>
  rpc<AdminAd[]>('admin_list_ads', { p_state: state || null, p_category: category || null, p_search: search.trim() || null, p_limit: limit, p_offset: offset });
export const saveAd = (id: string, data: AdPayload) => rpc<string>('admin_save_ad', { p_id: id, p_data: data });
/** Devuelve la ruta del logo (si tenía) para eliminar el archivo. */
export const deleteAd = (id: string) => rpc<string | null>('admin_delete_ad', { p_id: id });
export interface DirectorySummary { live: number; expiring_7d: number; expired: number; paused: number }
export const directorySummary = () => rpc<DirectorySummary | null>('admin_directory_summary');

const LOGO_BUCKET = 'ad-logos';
/** Sube el logo (reducido a 512 px) a la carpeta del aviso y devuelve su ruta. */
export async function uploadAdLogo(adId: string, file: File): Promise<string> {
  const blob = await prepareImage(file, 512);
  const path = `${adId}/${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
  const { error } = await supabase.storage.from(LOGO_BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return path;
}
export async function removeAdLogo(path: string): Promise<void> {
  await supabase.storage.from(LOGO_BUCKET).remove([path]);
}
export const adLogoUrl = (path: string) => supabase.storage.from(LOGO_BUCKET).getPublicUrl(path).data.publicUrl;
