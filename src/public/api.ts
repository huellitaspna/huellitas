import type { PublicProfile, ShareOutcome, SharePayload } from './types';

const BASE = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '');
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

async function call(fn: string, body: unknown): Promise<Response> {
  if (!BASE || !KEY) throw new Error('config');
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  try {
    return await fetch(`${BASE}/functions/v1/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      body: JSON.stringify(body),
      signal: ctl.signal,
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
    });
  } finally { clearTimeout(t); }
}

export type ProfileResult = { kind: 'ok'; profile: PublicProfile } | { kind: 'not_found' } | { kind: 'rate_limited' } | { kind: 'error' };

export async function fetchProfile(code: string): Promise<ProfileResult> {
  try {
    const res = await call('public-profile', { code });
    if (res.status === 404) return { kind: 'not_found' };
    if (res.status === 429) return { kind: 'rate_limited' };
    if (!res.ok) return { kind: 'error' };
    return { kind: 'ok', profile: (await res.json()) as PublicProfile };
  } catch { return { kind: 'error' }; }
}

export async function submitLocation(code: string, payload: SharePayload): Promise<ShareOutcome> {
  try {
    const res = await call('share-location', { code, ...payload });
    if (res.ok) return 'ok';
    if (res.status === 429) return 'rate_limited';
    if (res.status === 403) return 'captcha_failed';
    if (res.status === 409) return 'unavailable';
    if (res.status === 404) return 'not_found';
    return 'error';
  } catch { return 'error'; }
}

export function getPosition(): Promise<{ lat: number; lng: number; accuracy: number | null }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('unsupported'));
    // getCurrentPosition = una sola lectura puntual; jamás se hace seguimiento continuo.
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : null }),
      reject,
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}
