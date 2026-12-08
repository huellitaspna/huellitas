import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY (ver .env.example).');
}

/**
 * Cliente de Supabase para el navegador.
 * La clave "anon" es pública por diseño: la seguridad real la aplican RLS y los permisos de la base.
 * NUNCA incluir aquí la clave service_role.
 *
 * flowType 'pkce': los enlaces de verificación/recuperación usan ?code=... y no el fragmento (#),
 * que reservamos para el enrutado (HashRouter) en GitHub Pages.
 */
export const supabase = createClient(url, anonKey, {
  auth: {
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
