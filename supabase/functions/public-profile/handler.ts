import { CODE_RE, clientHash, corsHeaders, deviceKind, json, readJson, type Rpc } from '../_shared/http.ts';

export interface ProfileDeps {
  rpc: Rpc;
  /** Devuelve URL firmadas de corta duración para las rutas indicadas. */
  signUrls: (paths: string[]) => Promise<string[]>;
  salt: string;
  allowedOrigin?: string;
  log?: (msg: string, err?: unknown) => void;
}

const PROFILE_PER_MINUTE = 60;
const MISSES_PER_10_MIN = 20;

/**
 * POST { code } -> ficha pública del animal.
 * El código viaja en el cuerpo (no en la URL) para que no quede en registros de acceso.
 * Los fallos se responden siempre igual (404) y se limitan para frenar la enumeración de códigos.
 */
export async function handleProfile(req: Request, deps: ProfileDeps): Promise<Response> {
  const { allowedOrigin } = deps;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, allowedOrigin);

  const body = await readJson(req);
  const code = typeof body?.code === 'string' ? body.code : '';
  const hash = await clientHash(req, deps.salt);

  try {
    // 1) ¿Esta persona viene acumulando códigos inexistentes? Se la frena antes de consultar nada.
    const misses = await deps.rpc('rate_limit_count', { p_bucket: 'profile_miss', p_hash: hash, p_window_seconds: 600 });
    if (misses.error) throw misses.error;
    if (Number(misses.data) >= MISSES_PER_10_MIN) return json({ error: 'rate_limited' }, 429, allowedOrigin);

    // 2) Límite general de consultas.
    const hit = await deps.rpc('rate_limit_hit', { p_bucket: 'profile', p_hash: hash, p_window_seconds: 60, p_max: PROFILE_PER_MINUTE });
    if (hit.error) throw hit.error;
    if (hit.data === false) return json({ error: 'rate_limited' }, 429, allowedOrigin);

    const recordMiss = () => deps.rpc('rate_limit_hit', { p_bucket: 'profile_miss', p_hash: hash, p_window_seconds: 600, p_max: 1_000_000 });

    if (!CODE_RE.test(code)) {
      await recordMiss();
      return json({ error: 'not_found' }, 404, allowedOrigin);
    }

    const res = await deps.rpc('get_public_profile', { p_code: code, p_abuse_hash: hash, p_device_kind: deviceKind(req) });
    if (res.error) throw res.error;
    if (!res.data) {
      await recordMiss();
      return json({ error: 'not_found' }, 404, allowedOrigin);
    }

    const { photos, ...profile } = res.data as Record<string, unknown> & { photos?: string[] };
    const photo_urls = photos?.length ? await deps.signUrls(photos) : [];
    return json({ ...profile, photo_urls }, 200, allowedOrigin);
  } catch (err) {
    deps.log?.('public-profile error', err);
    return json({ error: 'server_error' }, 500, allowedOrigin);
  }
}
