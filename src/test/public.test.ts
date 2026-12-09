import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderProfile } from '../public/render';
import { mountShare, type ShareDeps } from '../public/share';
import type { PublicProfile } from '../public/types';

const profile = (over: Partial<PublicProfile> = {}): PublicProfile => ({
  status: 'lost', name: 'Luna', species: 'Perro', species_group: 'mammal', breed: 'Mestiza', sex: 'female',
  birth_date: null, approx_age_months: 48, color: 'Marrón', size: 'medium', approx_weight_kg: 12,
  physical_traits: 'Orejas caídas', distinguishing_marks: 'Mancha blanca en el pecho', owner_name: 'Ana García',
  health: {
    diseases: null, current_medication: 'Enalapril 5 mg', medication_dosage: 'una vez al día', allergies: 'Pollo',
    forbidden_foods: 'Chocolate', vision_issues: null, hearing_issues: 'Sorda del oído izquierdo', disabilities: null,
    mobility_issues: null, special_care: 'Acercarse de frente', handling_instructions: null, additional_notes: null,
    species_details: { neutered: true }, is_current: true, health_updated_at: '2026-12-01T10:00:00Z',
  },
  phones: [{ phone: '+5491112345678', whatsapp: true, label: 'Celular', primary: true }, { phone: '+5491187654321', whatsapp: false, label: null, primary: false }],
  photo_urls: ['https://signed.test/1.webp', 'https://signed.test/2.webp'],
  ...over,
});

const render = (p = profile()) => renderProfile(p, 'https://huella.example.com/');
const text = (el: Element) => el.textContent ?? '';

describe('ficha pública: contenido', () => {
  it('muestra nombre, características, contacto, salud y responsable', () => {
    const { root } = render();
    expect(root.querySelector('h1')!.textContent).toBe('Luna');
    expect(text(root)).toContain('Perro · Mestiza · Hembra · 4 años');
    expect(text(root)).toContain('Enalapril 5 mg — una vez al día');
    expect(text(root)).toContain('Pollo');
    expect(text(root)).toContain('Chocolate');
    expect(text(root)).toContain('Responsable: Ana García');
    expect(text(root)).toContain('Castrado/a');
  });

  it('prioriza medicación, alergias y alimentos prohibidos antes que el resto de la salud', () => {
    const labels = [...render().root.querySelectorAll('.item-label')].map((e) => e.textContent);
    expect(labels.indexOf('Medicación')).toBeLessThan(labels.indexOf('Audición'));
    expect(labels.indexOf('Alergias')).toBeLessThan(labels.indexOf('Cuidados especiales'));
    expect(labels.indexOf('No puede comer')).toBeLessThan(labels.indexOf('Cuidados especiales'));
  });

  it('el contacto aparece antes que la salud (se actúa primero)', () => {
    const html = render().root.innerHTML;
    expect(html.indexOf('Llamar')).toBeLessThan(html.indexOf('Salud y cuidados'));
  });

  it('botones: llamar para todos los teléfonos y WhatsApp solo donde corresponde', () => {
    const { root } = render();
    expect([...root.querySelectorAll('a.btn-call')].map((a) => a.getAttribute('href'))).toEqual(['tel:+5491112345678', 'tel:+5491187654321']);
    const wa = [...root.querySelectorAll('a.btn-wa')];
    expect(wa).toHaveLength(1);
    expect(wa[0].getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5491112345678\?text=/);
    expect(wa[0].getAttribute('rel')).toContain('noopener');
  });

  it('no muestra domicilio, microchip, correo ni identificadores', () => {
    const t = text(render().root).toLowerCase();
    for (const bad of ['domicilio', 'microchip', '@', 'uuid']) expect(t).not.toContain(bad);
  });

  it('sin salud cargada o desactualizada lo dice claramente', () => {
    expect(text(render(profile({ health: null })).root)).toContain('no cargó información de salud');
    const h = profile().health!;
    expect(text(render(profile({ health: { ...h, is_current: false } })).root)).toContain('puede estar desactualizada');
  });

  it('sin teléfonos habilitados lo avisa; sin fotos muestra un marcador', () => {
    const { root } = render(profile({ phones: [], photo_urls: [] }));
    expect(text(root)).toContain('no habilitó teléfonos');
    expect(root.querySelector('.photo-empty')).toBeTruthy();
  });
});

describe('ficha pública: estados', () => {
  it('perdido: aviso destacado', () => {
    const b = render(profile({ status: 'lost' })).root.querySelector('.banner-lost')!;
    expect(b.getAttribute('role')).toBe('status');
    expect(text(b)).toContain('PERDIDO');
  });
  it('encontrado: muestra esa condición', () => {
    expect(text(render(profile({ status: 'found' })).root.querySelector('.banner-found')!)).toContain('ENCONTRADO');
  });
  it('activo: sin aviso', () => {
    expect(render(profile({ status: 'active' })).root.querySelector('.banner')).toBeNull();
  });
  it('fallecido: aviso respetuoso, se conserva la ficha y no se ofrece compartir ubicación', () => {
    const { root, shareSlot } = render(profile({ status: 'deceased' }));
    expect(text(root.querySelector('.banner-deceased')!)).toContain('ya no está con nosotros');
    expect(root.querySelector('h1')!.textContent).toBe('Luna');
    expect(shareSlot).toBeNull();
    expect(root.querySelector('#share')).toBeNull();
  });
});

describe('ficha pública: seguridad (XSS)', () => {
  const evil = '<img src=x onerror=alert(1)>';
  it('todo dato de usuario se muestra como texto, nunca como HTML', () => {
    const h = profile().health!;
    const { root } = render(profile({
      name: evil, breed: evil, owner_name: evil, physical_traits: evil, color: evil,
      health: { ...h, allergies: evil, current_medication: '<script>alert(1)</script>', special_care: evil },
    }));
    expect(root.querySelector('img[src="x"]')).toBeNull();
    expect(root.querySelector('script')).toBeNull();
    expect(root.querySelector('[onerror]')).toBeNull();
    expect(text(root)).toContain(evil);
  });
  it('descarta teléfonos con formato inválido (p. ej. esquemas peligrosos)', () => {
    const { root } = render(profile({ phones: [{ phone: 'javascript:alert(1)', whatsapp: true, label: null, primary: true }] }));
    expect(root.querySelector('a[href^="javascript"]')).toBeNull();
    expect(text(root)).toContain('no habilitó teléfonos');
  });
});

describe('ubicación voluntaria', () => {
  let slot: HTMLElement;
  let deps: ShareDeps & { submit: ReturnType<typeof vi.fn>; getPosition: ReturnType<typeof vi.fn> };
  const q = (s: string) => slot.querySelector(s) as HTMLElement;
  const btn = (label: string) => [...slot.querySelectorAll('button')].find((b) => b.textContent === label) as HTMLButtonElement;
  const flush = () => new Promise((r) => setTimeout(r, 0));

  beforeEach(() => {
    slot = document.createElement('section');
    deps = { submit: vi.fn().mockResolvedValue('ok'), getPosition: vi.fn().mockResolvedValue({ lat: -34.6, lng: -58.4, accuracy: 20 }) };
    mountShare(slot, deps);
  });

  it('al abrir la ficha no se pide ni se envía nada', () => {
    expect(deps.getPosition).not.toHaveBeenCalled();
    expect(deps.submit).not.toHaveBeenCalled();
    expect(q('#share-panel').hidden).toBe(true);
    expect(text(slot)).toContain('opcional');
  });

  it('el panel se abre y se cierra con el botón', () => {
    btn('Compartir ubicación').click();
    expect(q('#share-panel').hidden).toBe(false);
    expect(btn('Compartir ubicación').getAttribute('aria-expanded')).toBe('true');
  });

  it('GPS: se lee solo al tocar el botón y NO se envía hasta confirmar', async () => {
    btn('Compartir ubicación').click();
    btn('Usar mi ubicación actual').click();
    await flush();
    expect(deps.getPosition).toHaveBeenCalledTimes(1);
    expect(deps.submit).not.toHaveBeenCalled();
    expect(text(slot)).toContain('Todavía no se envió');
    btn('Enviar al responsable').click();
    await flush();
    expect(deps.submit).toHaveBeenCalledWith(expect.objectContaining({ kind: 'gps', lat: -34.6, lng: -58.4, accuracy: 20 }));
    expect(text(q('.share-status'))).toContain('Gracias');
  });

  it('GPS: cancelar no envía nada', async () => {
    btn('Compartir ubicación').click();
    btn('Usar mi ubicación actual').click();
    await flush();
    btn('Cancelar').click();
    expect(deps.submit).not.toHaveBeenCalled();
    expect(text(q('.share-status'))).toContain('No se envió nada');
  });

  it('GPS: si no da permiso, se ofrece la ubicación escrita y no se envía nada', async () => {
    deps.getPosition.mockRejectedValue(new Error('denied'));
    btn('Compartir ubicación').click();
    btn('Usar mi ubicación actual').click();
    await flush();
    expect(deps.submit).not.toHaveBeenCalled();
    expect(text(q('.share-status'))).toContain('escribir dónde estás');
  });

  it('manual: exige una referencia mínima y luego la envía sin coordenadas', async () => {
    btn('Compartir ubicación').click();
    (q('#share-text') as HTMLTextAreaElement).value = 'ab';
    btn('Enviar esta referencia').click();
    expect(deps.submit).not.toHaveBeenCalled();
    (q('#share-text') as HTMLTextAreaElement).value = '  Plaza San Martín ';
    btn('Enviar esta referencia').click();
    await flush();
    const arg = deps.submit.mock.calls[0][0];
    expect(arg).toMatchObject({ kind: 'manual', text: 'Plaza San Martín' });
    expect(arg.lat).toBeUndefined();
    expect(arg.lng).toBeUndefined();
  });

  it('muestra un mensaje claro si hay demasiados envíos', async () => {
    deps.submit.mockResolvedValue('rate_limited');
    btn('Compartir ubicación').click();
    (q('#share-text') as HTMLTextAreaElement).value = 'Esquina de Corrientes y Callao';
    btn('Enviar esta referencia').click();
    await flush();
    expect(text(q('.share-status'))).toContain('Esperá unos minutos');
  });
});

describe('garantías de privacidad en el código', () => {
  const src = (f: string) => readFileSync(f, 'utf8');
  it('nunca se usa seguimiento continuo de ubicación', () => {
    for (const f of ['src/public/api.ts', 'src/public/share.ts', 'src/public/main.ts'])
      expect(src(f)).not.toMatch(/watchPosition/);
  });
  it('la ficha pública no usa innerHTML ni pide fuentes externas', () => {
    for (const f of ['src/public/render.ts', 'src/public/share.ts', 'src/public/main.ts', 'src/public/dom.ts'])
      expect(src(f)).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
    expect(src('src/public/public.css')).not.toMatch(/@import|googleapis/);
    expect(src('a/index.html')).not.toMatch(/googleapis|gstatic/);
  });
  it('la ficha declara noindex y no envía referer', () => {
    const html = src('a/index.html');
    expect(html).toMatch(/name="robots" content="noindex, nofollow/);
    expect(html).toMatch(/name="referrer" content="no-referrer"/);
    expect(src('public/robots.txt')).toMatch(/Disallow: \/a\//);
  });
  it('el service worker prioriza la red en páginas y no toca peticiones de otros orígenes', () => {
    const sw = src('public/sw.js');
    expect(sw).toMatch(/url\.origin !== self\.location\.origin\) return/);
    expect(sw).toMatch(/req\.mode === 'navigate'[\s\S]*fetch\(req\)/);
  });
});
