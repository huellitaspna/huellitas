interface MaybeDbError {
  message?: string;
  code?: string;
  details?: string;
}

/** Traduce errores de la base/Storage a mensajes comprensibles. */
export function humanizeError(e: unknown): string {
  const err = (e ?? {}) as MaybeDbError;
  const msg = err.message ?? '';
  if (msg.includes('limit_exceeded:animals')) return 'Alcanzaste el límite de mascotas por cuenta. Escribinos si necesitás más.';
  if (msg.includes('limit_exceeded:animal_photos')) return 'Alcanzaste el máximo de fotos para esta mascota.';
  if (msg.includes('limit_exceeded:contact_phones')) return 'Alcanzaste el máximo de teléfonos por cuenta.';
  if (err.code === '23505') {
    if (msg.includes('one_primary')) return 'Ya tenés un teléfono principal. Cambialo a "alternativo" antes de elegir otro.';
    if (msg.includes('phone_e164')) return 'Ese número ya está en tu lista.';
    return 'Ese registro ya existe.';
  }
  if (err.code === '42501' || msg.toLowerCase().includes('row-level security'))
    return 'No tenés permiso para hacer esto. Si tu cuenta fue suspendida, contactá a soporte.';
  if (err.code === '22023' && msg) return msg;
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) return 'Sin conexión. Revisá tu internet y probá de nuevo.';
  if (msg.includes('exceeded the maximum allowed size')) return 'La imagen es demasiado pesada.';
  return 'Ocurrió un error inesperado. Probá de nuevo.';
}

export function humanizeAuthError(e: unknown): string {
  const msg = ((e ?? {}) as MaybeDbError).message ?? '';
  const m = msg.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (m.includes('email not confirmed')) return 'Todavía no verificaste tu correo. Revisá tu bandeja de entrada.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiados intentos. Esperá unos minutos y probá de nuevo.';
  if (m.includes('captcha')) return 'No pudimos verificar que sos una persona. Probá de nuevo.';
  if (m.includes('password') && (m.includes('weak') || m.includes('should'))) return 'La contraseña es demasiado débil o común. Elegí otra.';
  if (m.includes('same password') || m.includes('different from the old')) return 'La nueva contraseña debe ser distinta de la actual.';
  if (m.includes('failed to fetch')) return 'Sin conexión. Revisá tu internet y probá de nuevo.';
  return 'No pudimos completar la acción. Probá de nuevo.';
}
