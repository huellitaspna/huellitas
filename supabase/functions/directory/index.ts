// Edge Function pública: consulta de la guía de servicios (filtros, sugerencias y resultados).
// Despliegue:  supabase functions deploy directory --no-verify-jwt
// Secretos:    HASH_SALT (obligatorio), ALLOWED_ORIGIN (recomendado: https://tu-dominio, sin ruta)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handleDirectory } from './handler.ts';

const salt = Deno.env.get('HASH_SALT');
if (!salt) throw new Error('Falta el secreto HASH_SALT');

const url = Deno.env.get('SUPABASE_URL')!;
const supabase = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve((req) =>
  handleDirectory(req, {
    salt,
    allowedOrigin: Deno.env.get('ALLOWED_ORIGIN') || undefined,
    logoBaseUrl: `${url}/storage/v1/object/public/ad-logos`,
    rpc: async (fn, args) => {
      const { data, error } = await supabase.rpc(fn, args);
      return { data, error: error ? { message: error.message } : null };
    },
    log: (msg, err) => {
      const detail = err instanceof Error ? err.message : String(err ?? '');
      console.error(msg, detail);
      supabase.from('error_logs').insert({ source: 'directory', message: `${msg}: ${detail}`.slice(0, 2000) }).then(() => {}, () => {});
    },
  }),
);
