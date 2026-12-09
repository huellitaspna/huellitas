import { CODE_RE, clientHash, clientIp, corsHeaders, json, readJson, type Rpc } from '../_shared/http.ts';

export interface ShareResult {
  ok: boolean;
  reason?: 'not_found' | 'unavailable' | 'rate_limited';
  owner_id?: string;
  animal_id?: string;
  animal_name?: string;
  notification_id?: string | null;
}

export interface ShareDeps {
  rpc: Rpc;
  salt: string;
  allowedOrigin?: string;
  /** Si está definida (hay secreto de Turnstile), el token es obligatorio. */
  verifyCaptcha?: (token: string | undefined, ip: string) => Promise<boolean>;
  /** Aviso por correo al responsable. Es opcional y nunca debe hacer fallar el envío. */
  notify?: (result: ShareResult) => Promise<void>;
  log?: (msg: string, err?: unknown) => void;
}

type Parsed =
  | { ok: true; kind: 'gps'; lat: number; lng: number; accuracy: number | null }
  | { ok: true; kind: 'manual'; text: string }
  | { ok: false };

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

export function parseLocation(body: Record<string, unknown>): Parsed {
  if (body.kind === 'gps') {
    const lat = body.lat, lng = body.lng, acc = body.accuracy;
    if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng)) return { ok: false };
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return { ok: false };
    const accuracy = typeof acc === 'number' && Number.isFinite(acc) && acc >= 0 && acc < 1e5 ? Math.round(acc * 10) / 10 : null;
    return { ok: true, kind: 'gps', lat: round6(lat), lng: round6(lng), accuracy };
  }
  if (body.kind === 'manual') {
    // eslint-disable-next-line no-control-regex
    const text = typeof body.text === 'string' ? body.text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim() : '';
    if (text.length < 3 || text.length > 300) return { ok: false };
    return { ok: true, kind: 'manual', text };
  }
  return { ok: false };
}

/** POST { code, kind: 'gps'|'manual', lat?, lng?, accuracy?, text?, captchaToken? } */
export async function handleShare(req: Request, deps: ShareDeps): Promise<Response> {
  const { allowedOrigin } = deps;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, allowedOrigin);

  const body = await readJson(req);
  if (!body || typeof body.code !== 'string' || !CODE_RE.test(body.code)) return json({ error: 'invalid_request' }, 400, allowedOrigin);
  const loc = parseLocation(body);
  if (!loc.ok) return json({ error: 'invalid_request' }, 400, allowedOrigin);

  const hash = await clientHash(req, deps.salt);
  try {
    const hit = await deps.rpc('rate_limit_hit', { p_bucket: 'location', p_hash: hash, p_window_seconds: 600, p_max: 5 });
    if (hit.error) throw hit.error;
    if (hit.data === false) return json({ error: 'rate_limited' }, 429, allowedOrigin);

    if (deps.verifyCaptcha) {
      const token = typeof body.captchaToken === 'string' ? body.captchaToken : undefined;
      if (!(await deps.verifyCaptcha(token, clientIp(req)))) return json({ error: 'captcha_failed' }, 403, allowedOrigin);
    }

    const res = await deps.rpc('submit_shared_location', {
      p_code: body.code,
      p_kind: loc.kind,
      p_lat: loc.kind === 'gps' ? loc.lat : null,
      p_lng: loc.kind === 'gps' ? loc.lng : null,
      p_accuracy: loc.kind === 'gps' ? loc.accuracy : null,
      p_text: loc.kind === 'manual' ? loc.text : null,
      p_abuse_hash: hash,
    });
    if (res.error) throw res.error;

    const result = res.data as ShareResult;
    if (!result?.ok) {
      const status = result?.reason === 'rate_limited' ? 429 : result?.reason === 'unavailable' ? 409 : 404;
      return json({ error: result?.reason ?? 'not_found' }, status, allowedOrigin);
    }

    try { await deps.notify?.(result); } catch (e) { deps.log?.('notify failed', e); }
    return json({ ok: true }, 200, allowedOrigin);
  } catch (err) {
    deps.log?.('share-location error', err);
    return json({ error: 'server_error' }, 500, allowedOrigin);
  }
}
