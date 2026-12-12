import { BASE } from './lib/appUrl';

/** Registra el service worker solo en producción (en desarrollo interfiere con el recargado en caliente). */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${BASE}sw.js`, { scope: BASE }).catch(() => {});
  });
}
