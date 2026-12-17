/** Nombre provisorio de la sección: se cambia solo acá. */
export const GUIDE_NAME = 'Guía de servicios';

/** Debe coincidir con ar_provinces() en la base (una prueba lo verifica). */
export const PROVINCES = [
  'Buenos Aires', 'Ciudad Autónoma de Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes',
  'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta',
  'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán',
] as const;

/** Debe coincidir con las categorías cargadas en la migración 0009 (una prueba lo verifica). */
export const AD_CATEGORIES = [
  { slug: 'chapitas', name: 'Chapitas y grabados' },
  { slug: 'forrajeria', name: 'Forrajerías y alimentos' },
  { slug: 'peluqueria', name: 'Peluquerías y estética' },
  { slug: 'guarderia', name: 'Guarderías y hoteles' },
  { slug: 'paseos', name: 'Paseadores y adiestramiento' },
  { slug: 'accesorios', name: 'Tiendas y accesorios' },
  { slug: 'otros', name: 'Otros servicios' },
] as const;

/**
 * Contacto para quienes quieran publicitar (VITE_ADVERTISE_CONTACT): un correo o un número de WhatsApp con +.
 * Si no está definido no se muestra la invitación (no se inventa ningún dato de contacto).
 */
export function advertiseLink(raw: string | undefined = import.meta.env.VITE_ADVERTISE_CONTACT): { href: string; label: string } | null {
  const v = (raw ?? '').trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return { href: `mailto:${v}?subject=${encodeURIComponent('Quiero publicar mi emprendimiento en Huellitas')}`, label: v };
  if (/^\+[1-9][0-9]{7,14}$/.test(v)) return { href: `https://wa.me/${v.slice(1)}?text=${encodeURIComponent('Hola, quiero publicar mi emprendimiento en Huellitas.')}`, label: 'WhatsApp' };
  return null;
}
