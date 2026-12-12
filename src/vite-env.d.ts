/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_TURNSTILE_SITE_KEY?: string;
  readonly VITE_PUBLIC_BASE_URL?: string;
  readonly VITE_BASE_PATH?: string;
  readonly VITE_ADVERTISE_CONTACT?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
