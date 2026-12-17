import { h, pawIcon } from './dom';
import type { PublicHealth, PublicProfile } from './types';
import { SEX_LABEL, SIZE_LABEL, SPECIES_DETAIL_FIELDS } from '../lib/labels';
import { ageLabel } from '../lib/validation';

const PHONE_RE = /^\+[1-9][0-9]{7,14}$/;

const BANNERS: Record<'lost' | 'found' | 'deceased', { cls: string; title: string; text: string }> = {
  lost: { cls: 'banner banner-lost', title: 'ESTE ANIMAL ESTÁ PERDIDO', text: 'Ayudalo a volver a casa: contactá a su responsable.' },
  found: { cls: 'banner banner-found', title: 'ESTE ANIMAL FUE ENCONTRADO', text: 'Si lo tenés con vos, avisale a su responsable.' },
  deceased: { cls: 'banner banner-deceased', title: 'Este animal ya no está con nosotros', text: 'Gracias por escanear su código y por tomarte el tiempo.' },
};

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { dateStyle: 'medium' });

function photoBlock(p: PublicProfile): HTMLElement {
  const wrap = h('section', { class: 'photo', 'aria-label': `Fotos de ${p.name}` });
  if (!p.photo_urls.length) {
    wrap.append(h('div', { class: 'photo-empty', role: 'img', 'aria-label': 'Sin foto' }, pawIcon(72)));
    return wrap;
  }
  const main = h('img', { class: 'photo-main', src: p.photo_urls[0], alt: `Foto de ${p.name}`, decoding: 'async', fetchpriority: 'high' });
  wrap.append(main);
  if (p.photo_urls.length > 1) {
    const row = h('div', { class: 'thumbs' });
    p.photo_urls.forEach((u, i) => {
      const b = h('button', { type: 'button', class: 'thumb', 'aria-label': `Ver foto ${i + 1}` }, h('img', { src: u, alt: '', loading: 'lazy' }));
      b.addEventListener('click', () => { main.src = u; });
      row.append(b);
    });
    wrap.append(row);
  }
  return wrap;
}

function contactBlock(p: PublicProfile): HTMLElement {
  const sec = h('section', { class: 'contact', 'aria-label': 'Contactar al responsable' });
  const valid = p.phones.filter((x) => PHONE_RE.test(x.phone));
  if (!valid.length) {
    sec.append(h('p', { class: 'note' }, 'El responsable no habilitó teléfonos de contacto en esta ficha.'));
    return sec;
  }
  for (const ph of valid) {
    const msg = encodeURIComponent(`Hola, encontré a ${p.name} (escaneé su código QR de Huellitas).`);
    const card = h('div', { class: 'phone' },
      h('div', { class: 'phone-num' }, ph.phone, ph.label ? h('span', { class: 'muted' }, ` · ${ph.label}`) : null),
      h('div', { class: 'phone-actions' },
        h('a', { class: 'btn btn-call', href: `tel:${ph.phone}` }, 'Llamar'),
        ph.whatsapp ? h('a', { class: 'btn btn-wa', href: `https://wa.me/${ph.phone.slice(1)}?text=${msg}`, target: '_blank', rel: 'noopener noreferrer' }, 'WhatsApp') : null,
      ),
    );
    sec.append(card);
  }
  return sec;
}

function item(label: string, value: string, strong = false): HTMLElement {
  return h('div', { class: strong ? 'item item-strong' : 'item' }, h('div', { class: 'item-label' }, label), h('div', { class: 'item-value' }, value));
}

export function healthItems(hl: PublicHealth, group: PublicProfile['species_group']): { important: HTMLElement[]; other: HTMLElement[] } {
  const important: HTMLElement[] = [];
  const other: HTMLElement[] = [];
  const med = [hl.current_medication, hl.medication_dosage].filter(Boolean).join(' — ');
  if (med) important.push(item('Medicación', med, true));
  if (hl.allergies) important.push(item('Alergias', hl.allergies, true));
  if (hl.forbidden_foods) important.push(item('No puede comer', hl.forbidden_foods, true));
  const rest: [string, string | null][] = [
    ['Enfermedades', hl.diseases], ['Cuidados especiales', hl.special_care], ['Cómo manipularlo', hl.handling_instructions],
    ['Visión', hl.vision_issues], ['Audición', hl.hearing_issues], ['Discapacidades', hl.disabilities],
    ['Movilidad', hl.mobility_issues], ['Observaciones', hl.additional_notes],
  ];
  for (const [l, v] of rest) if (v) other.push(item(l, v));
  for (const f of SPECIES_DETAIL_FIELDS[group]) {
    const v = hl.species_details?.[f.key];
    if (f.type === 'boolean' && v === true) other.push(item(f.label, 'Sí'));
    else if (f.type === 'text' && typeof v === 'string' && v) other.push(item(f.label, v));
  }
  return { important, other };
}

function healthBlock(p: PublicProfile): HTMLElement {
  const sec = h('section', { class: 'card', 'aria-labelledby': 'health-title' }, h('h2', { id: 'health-title' }, 'Salud y cuidados'));
  const { important, other } = p.health ? healthItems(p.health, p.species_group) : { important: [], other: [] };
  if (!important.length && !other.length) {
    sec.append(h('p', { class: 'note' }, 'El responsable no cargó información de salud.'));
    return sec;
  }
  sec.append(...important, ...other);
  if (p.health) {
    sec.append(h('p', { class: p.health.is_current ? 'fine' : 'fine fine-warn' },
      p.health.is_current ? `Información actualizada el ${fmtDate(p.health.health_updated_at)}.` : `Esta información puede estar desactualizada (última actualización: ${fmtDate(p.health.health_updated_at)}).`));
  }
  return sec;
}

function traitsBlock(p: PublicProfile): HTMLElement | null {
  const rows: [string, string][] = [];
  if (p.color) rows.push(['Color', p.color]);
  if (p.size) rows.push(['Tamaño', SIZE_LABEL[p.size]]);
  if (p.approx_weight_kg != null) rows.push(['Peso aproximado', `${p.approx_weight_kg} kg`]);
  if (p.physical_traits) rows.push(['Características', p.physical_traits]);
  if (p.distinguishing_marks) rows.push(['Señas particulares', p.distinguishing_marks]);
  if (!rows.length) return null;
  return h('section', { class: 'card', 'aria-labelledby': 'traits-title' }, h('h2', { id: 'traits-title' }, 'Cómo reconocerlo'), ...rows.map(([l, v]) => item(l, v)));
}

/** Construye la ficha completa. `shareSlot` es donde se monta la opción de compartir ubicación (no existe si el animal falleció). */
export function renderProfile(p: PublicProfile, homeUrl: string): { root: HTMLElement; shareSlot: HTMLElement | null } {
  const banner = p.status !== 'active' ? BANNERS[p.status] : null;
  const age = ageLabel(p.birth_date, p.approx_age_months);
  const sub = [p.species, p.breed, p.sex !== 'unknown' ? SEX_LABEL[p.sex] : null, age].filter(Boolean).join(' · ');
  const shareSlot = p.status === 'deceased' ? null : h('section', { class: 'card', id: 'share', 'aria-label': 'Compartir ubicación' });

  const root = h('main', { class: 'sheet' },
    banner ? h('div', { class: banner.cls, role: 'status' }, h('strong', {}, banner.title), h('span', {}, banner.text)) : null,
    photoBlock(p),
    h('header', { class: 'head' }, h('h1', {}, p.name), h('p', { class: 'sub' }, sub)),
    contactBlock(p),
    healthBlock(p),
    traitsBlock(p),
    h('p', { class: 'owner' }, 'Responsable: ', h('strong', {}, p.owner_name)),
    shareSlot,
    h('footer', { class: 'foot' }, 'Ficha de identificación · ', h('a', { href: homeUrl }, 'Huellitas')),
  );
  return { root, shareSlot };
}
