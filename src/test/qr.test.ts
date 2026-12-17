import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { buildQrUrl, isProvisionalBase, qrPngDataUrl, qrSvg, safeFilename } from '../lib/qr';

const CODE = 'Ab3_-xYz09QwErTyUiOpAs'; // 22 caracteres base64url

describe('URL del QR', () => {
  it('el código va en el fragmento (#), nunca en la ruta ni en la consulta', () => {
    const u = buildQrUrl(CODE, 'https://huella.example.com/');
    expect(u).toBe(`https://huella.example.com/a/#${CODE}`);
    expect(new URL(u).search).toBe('');
    expect(new URL(u).pathname).toBe('/a/');
  });
  it('detecta direcciones provisorias para no imprimir chapitas con ellas', () => {
    expect(isProvisionalBase('http://localhost:5173')).toBe(true);
    expect(isProvisionalBase('https://usuario.github.io')).toBe(true);
    expect(isProvisionalBase('https://huella.example.com')).toBe(false);
    expect(isProvisionalBase('no-es-url')).toBe(true);
  });
});

describe('despliegue en subcarpeta (GitHub Pages de proyecto)', () => {
  it('la URL del QR conserva la subcarpeta', () => {
    expect(buildQrUrl(CODE, 'https://huellitaspna.github.io/huellitas')).toBe(`https://huellitaspna.github.io/huellitas/a/#${CODE}`);
  });
  it('github.io se considera provisorio aunque tenga subcarpeta', () => {
    expect(isProvisionalBase('https://huellitaspna.github.io/huellitas')).toBe(true);
  });
});

describe('imagen del QR', () => {
  const url = buildQrUrl(CODE, 'https://huella.example.com');

  it('el PNG generado se puede escanear y contiene exactamente la URL', async () => {
    const dataUrl = await qrPngDataUrl(url, 512);
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    const png = PNG.sync.read(Buffer.from(dataUrl.split(',')[1], 'base64'));
    expect(png.width).toBeGreaterThanOrEqual(512);
    const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    expect(decoded?.data).toBe(url);
  });

  it('el PNG se sigue leyendo con un 15% de daño en el centro (corrección de errores)', async () => {
    const png = PNG.sync.read(Buffer.from((await qrPngDataUrl(url, 512)).split(',')[1], 'base64'));
    const side = Math.round(png.width * 0.15), x0 = Math.round((png.width - side) / 2);
    for (let y = x0; y < x0 + side; y++) for (let x = x0; x < x0 + side; x++) { const i = (y * png.width + x) * 4; png.data[i] = png.data[i + 1] = png.data[i + 2] = 255; }
    expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toBe(url);
  });

  it('el SVG es vectorial y no contiene scripts', async () => {
    const svg = await qrSvg(url);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).not.toMatch(/<script|onload|javascript:/i);
  });

  it('el QR no contiene datos personales: solo la URL con el código', async () => {
    const png = PNG.sync.read(Buffer.from((await qrPngDataUrl(url, 512)).split(',')[1], 'base64'));
    const data = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)!.data;
    expect(data).toMatch(/^https:\/\/huella\.example\.com\/a\/#[A-Za-z0-9_-]{22}$/);
  });
});

describe('nombre de archivo', () => {
  it('queda seguro y sin acentos', () => {
    expect(safeFilename('Luna Ñandú!')).toBe('huellitas-qr-luna-nandu');
    expect(safeFilename('../../etc/passwd')).toBe('huellitas-qr-etc-passwd');
    expect(safeFilename('***')).toBe('huellitas-qr-mascota');
  });
});
