// Edge Function pública: ficha de identificación al escanear el QR.
// Despliegue:  supabase functions deploy public-profile --no-verify-jwt
// Secretos:    HASH_SALT (obligatorio), ALLOWED_ORIGIN (recomendado: https://tu-dominio)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handleProfile } from './handler.ts';

const salt = Deno.env.get('HASH_SALT');
if (!salt) throw new Error('Falta el secreto HASH_SALT');

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve((req) =>
  handleProfile(req, {
    salt,
    allowedOrigin: Deno.env.get('ALLOWED_ORIGIN') || undefined,
    rpc: async (fn, args) => {
      const { data, error } = await supabase.rpc(fn, args);
      return { data, error: error ? { message: error.message } : null };
    },
    signUrls: async (paths) => {
      const { data } = await supabase.storage.from('animal-photos').createSignedUrls(paths, 600);
      return (data ?? []).map((d) => d.signedUrl).filter((u): u is string => Boolean(u));
    },
    log: (msg, err) => console.error(msg, err instanceof Error ? err.message : err),
  }),
);
