import QRCode from 'qrcode';
import { BASE } from './appUrl';

const DARK = '#1e2812';
const LIGHT = '#ffffff';

/** Dirección base del QR. Definir VITE_PUBLIC_BASE_URL con el dominio definitivo antes de imprimir chapitas. */
export function publicBaseUrl(): string {
  const fromEnv = (import.meta.env.VITE_PUBLIC_BASE_URL as string | undefined)?.trim();
  return (fromEnv || `${window.location.origin}${BASE}`).replace(/\/+$/, '');
}

/** El código va después del # para que nunca llegue al servidor de hosting ni a registros de acceso. */
export function buildQrUrl(code: string, base: string = publicBaseUrl()): string {
  return `${base.replace(/\/+$/, '')}/a/#${code}`;
}

/** true si la dirección base es provisoria (no conviene grabar chapitas con ella). */
export function isProvisionalBase(base: string = publicBaseUrl()): boolean {
  try {
    const h = new URL(base).hostname;
    return h === 'localhost' || h === '127.0.0.1' || h.endsWith('.github.io') || h.endsWith('.vercel.app') || h.endsWith('.pages.dev');
  } catch {
    return true;
  }
}

// Corrección de errores "Q" (25%): tolera rayones y desgaste en chapitas. Margen de 4 módulos (estándar).
const opts = { errorCorrectionLevel: 'Q' as const, margin: 4, color: { dark: DARK, light: LIGHT } };

export const qrSvg = (url: string) => QRCode.toString(url, { ...opts, type: 'svg' });
export const qrPngDataUrl = (url: string, px: number) => QRCode.toDataURL(url, { ...opts, width: px });
export const svgToDataUri = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function downloadSvg(svg: string, filename: string) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  downloadDataUrl(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const safeFilename = (name: string) =>
  `huellitas-qr-${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'mascota'}`;
