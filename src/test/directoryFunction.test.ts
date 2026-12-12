import { describe, expect, it, vi } from 'vitest';
import { handleDirectory, type DirectoryDeps } from '../../supabase/functions/directory/handler';

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('https://x.test/fn', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'x-forwarded-for': '203.0.113.9', ...headers } });

function make(map: Record<string, (a: Record<string, unknown>) => { data: unknown; error?: { message: string } | null }> = {}) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const deps: DirectoryDeps = {
    salt: 'sal', logoBaseUrl: 'https://p.supabase.co/storage/v1/object/public/ad-logos/',
    rpc: async (fn, args) => {
      calls.push({ fn, args });
      const r = (map[fn] ?? (fn === 'rate_limit_hit' ? () => ({ data: true }) : () => ({ data: null })))(args);
      return { data: r.data, error: r.error ?? null };
    },
  };
  return { deps, calls };
}

describe('función pública "directory"', () => {
  it('responde al preflight y rechaza métodos que no sean POST', async () => {
    const { deps } = make();
    expect((await handleDirectory(new Request('https://x.test', { method: 'OPTIONS' }), deps)).status).toBe(204);
    expect((await handleDirectory(new Request('https://x.test', { method: 'GET' }), deps)).status).toBe(405);
  });

  it('rechaza acciones desconocidas o cuerpos inválidos sin tocar la base', async () => {
    const { deps, calls } = make();
    for (const b of [{ action: 'borrar' }, {}, 'no es json', { action: 1 }]) expect((await handleDirectory(post(b), deps)).status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it('limita la frecuencia por persona', async () => {
    const { deps, calls } = make({ rate_limit_hit: () => ({ data: false }) });
    expect((await handleDirectory(post({ action: 'suggest', q: 'ros' }), deps)).status).toBe(429);
    expect(calls.some((c) => c.fn === 'directory_suggest')).toBe(false);
  });

  it('sugerencias: recorta el texto y devuelve la lista', async () => {
    const { deps, calls } = make({ directory_suggest: () => ({ data: [{ kind: 'city', label: 'Rosario (Santa Fe)' }] }) });
    const res = await handleDirectory(post({ action: 'suggest', q: '  ' + 'a'.repeat(100) }), deps);
    expect(res.status).toBe(200);
    expect((await res.json()).suggestions).toHaveLength(1);
    expect(String(calls.find((c) => c.fn === 'directory_suggest')!.args.p_q)).toHaveLength(40);
  });

  it('búsqueda: sanea los parámetros y arma la URL del logo sin exponer la ruta interna', async () => {
    const { deps, calls } = make({
      directory_search: () => ({ data: { total: 1, items: [{ id: 'a', name: 'Grabados', logo_path: 'uuid-1/logo con espacio.webp' }, { id: 'b', name: 'Sin logo', logo_path: null }] } }),
    });
    const res = await handleDirectory(post({ action: 'search', province: 'Santa Fe', city: 'Rosario', postal: '2000', category: 'chapitas', seed: 'ab-12!x', limit: 9999, offset: -4 }), deps);
    const body = await res.json();
    expect(body.total).toBe(1);
    expect(body.items[0].logo_url).toBe('https://p.supabase.co/storage/v1/object/public/ad-logos/uuid-1/logo%20con%20espacio.webp');
    expect(body.items[0].logo_path).toBeUndefined();
    expect(body.items[1].logo_url).toBeNull();
    expect(calls.find((c) => c.fn === 'directory_search')!.args).toMatchObject({ p_province: 'Santa Fe', p_city: 'Rosario', p_postal: '2000', p_category: 'chapitas', p_seed: 'ab12x', p_limit: 50, p_offset: 0 });
  });

  it('una categoría con caracteres raros no llega a la base como filtro válido', async () => {
    const { deps, calls } = make({ directory_search: () => ({ data: { total: 0, items: [] } }) });
    await handleDirectory(post({ action: 'search', category: "x'; drop table--" }), deps);
    expect(calls.find((c) => c.fn === 'directory_search')!.args.p_category).toBe('__invalid__');
  });

  it('facetas y errores internos', async () => {
    const ok = make({ directory_facets: () => ({ data: { total: 3, provinces: [], categories: [] } }) });
    expect((await (await handleDirectory(post({ action: 'facets' }), ok.deps)).json()).total).toBe(3);
    const log = vi.fn();
    const bad = make({ directory_search: () => ({ data: null, error: { message: 'relation "secreta" does not exist' } }) });
    const res = await handleDirectory(post({ action: 'search' }), { ...bad.deps, log });
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('secreta');
    expect(log).toHaveBeenCalled();
  });
});
