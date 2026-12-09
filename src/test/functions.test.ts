import { describe, expect, it, vi } from 'vitest';
import { handleProfile, type ProfileDeps } from '../../supabase/functions/public-profile/handler';
import { handleShare, parseLocation, type ShareDeps } from '../../supabase/functions/share-location/handler';
import { clientHash } from '../../supabase/functions/_shared/http';

const CODE = 'abcdefghijklmnopqrstuv'; // 22 caracteres válidos
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://x.test/fn', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'x-forwarded-for': '203.0.113.7', ...headers } });

type RpcMap = Record<string, (args: Record<string, unknown>) => { data: unknown; error?: { message: string } | null }>;
function makeRpc(map: RpcMap) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const rpc: ProfileDeps['rpc'] = async (fn, args) => {
    calls.push({ fn, args });
    const r = (map[fn] ?? (() => ({ data: null })))(args);
    return { data: r.data, error: r.error ?? null };
  };
  return { rpc, calls };
}

const okLimits: RpcMap = { rate_limit_count: () => ({ data: 0 }), rate_limit_hit: () => ({ data: true }) };

describe('public-profile', () => {
  const base = (rpc: ProfileDeps['rpc'], extra: Partial<ProfileDeps> = {}): ProfileDeps => ({ rpc, salt: 'sal', signUrls: async (p) => p.map((x) => `https://signed/${x}`), ...extra });

  it('responde al preflight CORS y rechaza métodos que no sean POST', async () => {
    const { rpc } = makeRpc(okLimits);
    expect((await handleProfile(new Request('https://x.test', { method: 'OPTIONS' }), base(rpc))).status).toBe(204);
    expect((await handleProfile(new Request('https://x.test?code=' + CODE, { method: 'GET' }), base(rpc))).status).toBe(405);
  });

  it('devuelve la ficha con URL firmadas, sin rutas internas, sin caché y sin indexación', async () => {
    const { rpc, calls } = makeRpc({ ...okLimits, get_public_profile: () => ({ data: { name: 'Luna', status: 'lost', photos: ['o/a/1.webp'] } }) });
    const res = await handleProfile(post({ code: CODE }, { 'user-agent': 'iPhone Mobile' }), base(rpc));
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Robots-Tag')).toContain('noindex');
    const body = await res.json();
    expect(body).toMatchObject({ name: 'Luna', photo_urls: ['https://signed/o/a/1.webp'] });
    expect(body.photos).toBeUndefined();
    const call = calls.find((c) => c.fn === 'get_public_profile')!;
    expect(call.args.p_device_kind).toBe('mobile');
    expect(call.args.p_abuse_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(calls)).not.toContain('203.0.113.7'); // la IP en claro nunca llega a la base
  });

  it('un código mal formado da 404 sin consultar la ficha y cuenta como intento fallido', async () => {
    const { rpc, calls } = makeRpc(okLimits);
    const res = await handleProfile(post({ code: 'corto' }), base(rpc));
    expect(res.status).toBe(404);
    expect(calls.some((c) => c.fn === 'get_public_profile')).toBe(false);
    expect(calls.some((c) => c.fn === 'rate_limit_hit' && c.args.p_bucket === 'profile_miss')).toBe(true);
  });

  it('un código inexistente da 404 y se registra como intento fallido', async () => {
    const { rpc, calls } = makeRpc({ ...okLimits, get_public_profile: () => ({ data: null }) });
    expect((await handleProfile(post({ code: CODE }), base(rpc))).status).toBe(404);
    expect(calls.filter((c) => c.args.p_bucket === 'profile_miss' && c.fn === 'rate_limit_hit')).toHaveLength(1);
  });

  it('frena con 429 a quien acumula códigos inexistentes (enumeración), sin consultar nada más', async () => {
    const { rpc, calls } = makeRpc({ ...okLimits, rate_limit_count: () => ({ data: 20 }) });
    expect((await handleProfile(post({ code: CODE }), base(rpc))).status).toBe(429);
    expect(calls.some((c) => c.fn === 'get_public_profile')).toBe(false);
  });

  it('frena con 429 al superar el límite general', async () => {
    const { rpc, calls } = makeRpc({ rate_limit_count: () => ({ data: 0 }), rate_limit_hit: () => ({ data: false }) });
    expect((await handleProfile(post({ code: CODE }), base(rpc))).status).toBe(429);
    expect(calls.some((c) => c.fn === 'get_public_profile')).toBe(false);
  });

  it('ante un error interno responde 500 genérico sin filtrar detalles', async () => {
    const { rpc } = makeRpc({ ...okLimits, get_public_profile: () => ({ data: null, error: { message: 'relation "secret_table" does not exist' } }) });
    const log = vi.fn();
    const res = await handleProfile(post({ code: CODE }), base(rpc, { log }));
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('secret_table');
    expect(log).toHaveBeenCalled();
  });

  it('el hash depende de la IP, la sal y el día (no permite seguimiento prolongado)', async () => {
    const a = await clientHash(post({}), 'sal', new Date('2026-12-08T10:00:00Z'));
    expect(await clientHash(post({}), 'sal', new Date('2026-12-08T23:00:00Z'))).toBe(a);
    expect(await clientHash(post({}), 'sal', new Date('2026-12-09T01:00:00Z'))).not.toBe(a);
    expect(await clientHash(post({}), 'otra', new Date('2026-12-08T10:00:00Z'))).not.toBe(a);
    expect(await clientHash(post({}, { 'x-forwarded-for': '198.51.100.1' }), 'sal', new Date('2026-12-08T10:00:00Z'))).not.toBe(a);
  });
});

describe('share-location', () => {
  const base = (rpc: ShareDeps['rpc'], extra: Partial<ShareDeps> = {}): ShareDeps => ({ rpc, salt: 'sal', ...extra });
  const okShare: RpcMap = { rate_limit_hit: () => ({ data: true }), submit_shared_location: () => ({ data: { ok: true, owner_id: 'o', animal_id: 'a', animal_name: 'Luna', notification_id: 'n' } }) };

  it('valida el cuerpo antes de tocar la base', async () => {
    const { rpc, calls } = makeRpc(okShare);
    const bad = [
      { code: 'x', kind: 'manual', text: 'Plaza' },
      { code: CODE, kind: 'otro' },
      { code: CODE, kind: 'gps', lat: 200, lng: 0 },
      { code: CODE, kind: 'gps', lat: 'a', lng: 0 },
      { code: CODE, kind: 'manual', text: 'ab' },
      { code: CODE, kind: 'manual', text: 'x'.repeat(301) },
    ];
    for (const b of bad) expect((await handleShare(post(b), base(rpc))).status).toBe(400);
    expect((await handleShare(post('no es json'), base(rpc))).status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it('acepta GPS, redondea coordenadas y no las devuelve en la respuesta', async () => {
    const { rpc, calls } = makeRpc(okShare);
    const res = await handleShare(post({ code: CODE, kind: 'gps', lat: -34.603722123456, lng: -58.381592987, accuracy: 12.34 }), base(rpc));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const args = calls.find((c) => c.fn === 'submit_shared_location')!.args;
    expect(args).toMatchObject({ p_kind: 'gps', p_lat: -34.603722, p_lng: -58.381593, p_accuracy: 12.3, p_text: null });
    expect(String(args.p_abuse_hash)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('acepta ubicación manual sin coordenadas y limpia el texto', async () => {
    const { rpc, calls } = makeRpc(okShare);
    await handleShare(post({ code: CODE, kind: 'manual', text: '  Plaza\n\tSan   Martín ', lat: 1, lng: 2 }), base(rpc));
    expect(calls.find((c) => c.fn === 'submit_shared_location')!.args).toMatchObject({ p_kind: 'manual', p_text: 'Plaza San Martín', p_lat: null, p_lng: null });
  });

  it('exige captcha cuando está configurado', async () => {
    const { rpc, calls } = makeRpc(okShare);
    const verifyCaptcha = vi.fn(async (t?: string) => t === 'bueno');
    expect((await handleShare(post({ code: CODE, kind: 'manual', text: 'Plaza' }), base(rpc, { verifyCaptcha }))).status).toBe(403);
    expect((await handleShare(post({ code: CODE, kind: 'manual', text: 'Plaza', captchaToken: 'malo' }), base(rpc, { verifyCaptcha }))).status).toBe(403);
    expect(calls.some((c) => c.fn === 'submit_shared_location')).toBe(false);
    expect((await handleShare(post({ code: CODE, kind: 'manual', text: 'Plaza', captchaToken: 'bueno' }), base(rpc, { verifyCaptcha }))).status).toBe(200);
  });

  it('limita la frecuencia por persona', async () => {
    const { rpc, calls } = makeRpc({ ...okShare, rate_limit_hit: () => ({ data: false }) });
    expect((await handleShare(post({ code: CODE, kind: 'manual', text: 'Plaza' }), base(rpc))).status).toBe(429);
    expect(calls.some((c) => c.fn === 'submit_shared_location')).toBe(false);
  });

  it('traduce los rechazos de la base y no falla si el aviso por correo falla', async () => {
    for (const [reason, status] of [['not_found', 404], ['unavailable', 409], ['rate_limited', 429]] as const) {
      const { rpc } = makeRpc({ ...okShare, submit_shared_location: () => ({ data: { ok: false, reason } }) });
      expect((await handleShare(post({ code: CODE, kind: 'manual', text: 'Plaza' }), base(rpc))).status).toBe(status);
    }
    const { rpc } = makeRpc(okShare);
    const notify = vi.fn().mockRejectedValue(new Error('smtp caído'));
    expect((await handleShare(post({ code: CODE, kind: 'manual', text: 'Plaza' }), base(rpc, { notify, log: vi.fn() }))).status).toBe(200);
    expect(notify).toHaveBeenCalledOnce();
  });

  it('parseLocation rechaza NaN e infinitos', () => {
    expect(parseLocation({ kind: 'gps', lat: NaN, lng: 0 }).ok).toBe(false);
    expect(parseLocation({ kind: 'gps', lat: Infinity, lng: 0 }).ok).toBe(false);
  });
});
