const BASE = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '');
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export interface Facets {
  total: number;
  provinces: { name: string; count: number }[];
  categories: { slug: string; name: string; count: number }[];
}
export interface Suggestion {
  kind: 'province' | 'city' | 'postal';
  label: string;
  province: string | null;
  city: string | null;
  postal: string | null;
  count: number;
}
export interface DirectoryAd {
  id: string; name: string; category: string; category_name: string; description: string | null; services: string | null;
  address: string; city: string; province: string; postal_code: string; phone: string; whatsapp: boolean;
  website: string | null; latitude: number | null; longitude: number | null; ships_nationwide: boolean;
  logo_url: string | null; local: boolean;
}
export interface SearchParams { province?: string | null; city?: string | null; postal?: string | null; category?: string | null; seed: string; limit?: number; offset?: number }
export interface SearchResult { total: number; items: DirectoryAd[] }

export class DirectoryError extends Error {
  constructor(public kind: 'rate_limited' | 'error') { super(kind); }
}

async function call<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  if (!BASE || !KEY) throw new DirectoryError('error');
  let res: Response;
  try {
    res = await fetch(`${BASE}/functions/v1/directory`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify(body),
      credentials: 'omit', referrerPolicy: 'no-referrer', signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new DirectoryError('error');
  }
  if (res.status === 429) throw new DirectoryError('rate_limited');
  if (!res.ok) throw new DirectoryError('error');
  return (await res.json()) as T;
}

export const getFacets = () => call<Facets>({ action: 'facets' });
export const suggest = async (q: string, signal?: AbortSignal) => (await call<{ suggestions: Suggestion[] }>({ action: 'suggest', q }, signal)).suggestions;
export const search = (p: SearchParams) => call<SearchResult>({ action: 'search', ...p });
