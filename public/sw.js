/* Service worker de Huellitas.
 * - Páginas (incluida la ficha /a/): RED PRIMERO, para que el estado (perdido/encontrado) sea siempre el actual.
 *   Si no hay red, se usa la última copia del armazón de la página.
 * - Archivos con hash (/assets/*): caché primero (son inmutables).
 * - Todo lo que no sea del mismo origen (Supabase, funciones, fotos firmadas) NO se toca ni se guarda.
 */
const VERSION = 'huellitas-v2';
// Ruta base donde vive el service worker ('/' o '/repo/'): funciona en dominio propio y en subcarpeta.
const BASE = new URL('./', self.location).pathname;
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(PAGES).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match(BASE))),
    );
    return;
  }

  if (url.pathname.startsWith(BASE + 'assets/') || url.pathname.startsWith(BASE + 'icons/')) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(ASSETS).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
  }
});
