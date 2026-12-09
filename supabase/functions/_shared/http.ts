// Utilidades compartidas por las Edge Functions públicas. Sin dependencias de Deno: se prueban con Vitest.

export const CODE_RE = /^[A-Za-z0-9_-]{22}$/;

export interface RpcResult {
  data: unknown;
  error: { message: string } | null;
}
export type Rpc = (fn: string, args: Record<string, unknown>) => Promise<RpcResult>;

export function corsHeaders(allowedOrigin?: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': allowedOrigin || '*',
    'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function json(body: unknown, status: number, allowedOrigin?: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(allowedOrigin),
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return fwd || req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || 'unknown';
}

/**
 * Hash con sal y fecha: sirve para limitar abuso sin guardar la IP.
 * Al cambiar cada día, no permite seguir a una persona a lo largo del tiempo.
 */
export async function clientHash(req: Request, salt: string, now: Date = new Date()): Promise<string> {
  const day = now.toISOString().slice(0, 10);
  const data = new TextEncoder().encode(`${salt}|${day}|${clientIp(req)}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function deviceKind(req: Request): 'mobile' | 'desktop' {
  return /Mobi|Android|iPhone|iPad/i.test(req.headers.get('user-agent') ?? '') ? 'mobile' : 'desktop';
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const raw = await req.text();
    if (raw.length > 4096) return null;
    const v = JSON.parse(raw);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
