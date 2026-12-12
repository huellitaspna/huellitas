/** Ruta base de la app: '/' con dominio propio, '/repo/' en GitHub Pages de proyecto. */
export const BASE = import.meta.env.BASE_URL;

/** URL absoluta dentro de la app, p. ej. appUrl('/panel') -> https://dominio/repo/#/panel */
export function appUrl(hashRoute = ''): string {
  return `${window.location.origin}${BASE}${hashRoute ? '#' + hashRoute : ''}`;
}
