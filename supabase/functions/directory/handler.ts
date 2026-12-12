import { clientHash, corsHeaders, json, readJson, type Rpc } from '../_shared/http.ts';

export interface DirectoryDeps {
  rpc: Rpc;
  salt: string;
  /** URL base pública del bucket de logos, p. ej. https://xxxx.supabase.co/storage/v1/object/public/ad-logos */
  logoBaseUrl: string;
  allowedOrigin?: string;
  log?: (msg: string, err?: unknown) => void;
}

const PER_MINUTE = 180; // generoso: el buscador consulta mientras se escribe
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v: unknown, min: number, max: number, dflt: number): number => {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : dflt;
  return Math.min(max, Math.max(min, n));
};

/**
 * POST { action: 'facets' | 'suggest' | 'search', ... } -> datos públicos de la guía de servicios.
 * Solo devuelve lo que decide la base (lista blanca): nunca notas internas ni vigencias.
 */
export async function handleDirectory(req: Request, deps: DirectoryDeps): Promise<Response> {
  const { allowedOrigin } = deps;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, allowedOrigin);

  const body = await readJson(req);
  const action = body?.action;
  if (action !== 'facets' && action !== 'suggest' && action !== 'search') return json({ error: 'invalid_request' }, 400, allowedOrigin);

  const hash = await clientHash(req, deps.salt);
  try {
    const hit = await deps.rpc('rate_limit_hit', { p_bucket: 'directory', p_hash: hash, p_window_seconds: 60, p_max: PER_MINUTE });
    if (hit.error) throw hit.error;
    if (hit.data === false) return json({ error: 'rate_limited' }, 429, allowedOrigin);

    if (action === 'facets') {
      const r = await deps.rpc('directory_facets', {});
      if (r.error) throw r.error;
      return json(r.data, 200, allowedOrigin);
    }

    if (action === 'suggest') {
      const r = await deps.rpc('directory_suggest', { p_q: str(body!.q, 40) });
      if (r.error) throw r.error;
      return json({ suggestions: r.data ?? [] }, 200, allowedOrigin);
    }

    const category = str(body!.category, 30);
    const r = await deps.rpc('directory_search', {
      p_province: str(body!.province, 40) || null,
      p_city: str(body!.city, 80) || null,
      p_postal: str(body!.postal, 10) || null,
      p_category: /^[a-z-]*$/.test(category) ? category || null : '__invalid__',
      p_seed: str(body!.seed, 20).replace(/[^A-Za-z0-9]/g, ''),
      p_limit: int(body!.limit, 1, 50, 20),
      p_offset: int(body!.offset, 0, 10000, 0),
    });
    if (r.error) throw r.error;

    const result = r.data as { total: number; items: Array<Record<string, unknown> & { logo_path?: string | null }> };
    const items = (result?.items ?? []).map(({ logo_path, ...rest }) => ({
      ...rest,
      logo_url: logo_path ? `${deps.logoBaseUrl.replace(/\/+$/, '')}/${logo_path.split('/').map(encodeURIComponent).join('/')}` : null,
    }));
    return json({ total: result?.total ?? 0, items }, 200, allowedOrigin);
  } catch (err) {
    deps.log?.('directory error', err);
    return json({ error: 'server_error' }, 500, allowedOrigin);
  }
}
