/**
 * Fotos opcionales de la portada. Si agregás un archivo con el nombre indicado en src/assets/photos/,
 * aparece solo (sin tocar código); si no existe, se muestra la ilustración.
 *   hero.(jpg|jpeg|png|webp|avif)   perro con la chapita QR  (portada, imagen principal)
 *   gato.(jpg|jpeg|png|webp|avif)   gato                     (portada, imagen chica)
 */
const files = import.meta.glob('../assets/photos/*.{jpg,jpeg,png,webp,avif}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export function photo(name: string): string | null {
  const key = Object.keys(files).find((p) => (p.split('/').pop() ?? '').replace(/\.[^.]+$/, '').toLowerCase() === name);
  return key ? files[key] : null;
}
