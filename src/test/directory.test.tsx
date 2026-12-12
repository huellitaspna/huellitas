import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { authMock, rpcMock, supabaseMock } from './supabaseMock';

vi.mock('../lib/supabase', () => ({ supabase: supabaseMock }));
vi.mock('../lib/directoryApi', async () => {
  const actual = await vi.importActual<typeof import('../lib/directoryApi')>('../lib/directoryApi');
  return { ...actual, getFacets: vi.fn(), suggest: vi.fn(), search: vi.fn() };
});

import * as api from '../lib/directoryApi';
import { AuthProvider } from '../lib/auth';
import Directory from '../pages/Directory';
import AdminDirectory from '../pages/admin/AdminDirectory';
import { AdCard } from '../components/AdCard';
import { AD_CATEGORIES, PROVINCES, advertiseLink } from '../lib/directoryData';
import { mapsUrl, parseCoordinates } from '../lib/maps';
import { addMonths, emptyAdForm, formToPayload, renewedUntil, validateAdForm, type AdminAd } from '../lib/adForm';
import { humanizeError } from '../lib/errors';

const ad = (over: Partial<api.DirectoryAd> = {}): api.DirectoryAd => ({
  id: 'a1', name: 'Grabados Rosario', category: 'chapitas', category_name: 'Chapitas y grabados', description: 'Grabado láser de chapitas',
  services: 'Chapitas, medallas', address: 'Córdoba 1234', city: 'Rosario', province: 'Santa Fe', postal_code: '2000', phone: '+5493415551234',
  whatsapp: true, website: 'https://grabados.example.com', latitude: null, longitude: null, ships_nationwide: false, logo_url: null, local: true, ...over,
});
const FACETS: api.Facets = {
  total: 3,
  provinces: [{ name: 'Entre Ríos', count: 1 }, { name: 'Santa Fe', count: 2 }],
  categories: [{ slug: 'chapitas', name: 'Chapitas y grabados', count: 2 }, { slug: 'forrajeria', name: 'Forrajerías y alimentos', count: 1 }, { slug: 'otros', name: 'Otros servicios', count: 0 }],
};
const searchMock = vi.mocked(api.search);
const lastSearch = () => searchMock.mock.calls.at(-1)![0];

function renderGuide(path = '/guia') {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/guia" element={<AuthProvider><Directory /></AuthProvider>} /></Routes></MemoryRouter>);
}

beforeEach(() => {
  authMock.session = null;
  vi.mocked(api.getFacets).mockResolvedValue(FACETS);
  vi.mocked(api.suggest).mockReset();
  vi.mocked(api.suggest).mockResolvedValue([]);
  searchMock.mockReset();
  searchMock.mockResolvedValue({ total: 1, items: [ad()] });
});

describe('guía de servicios (público)', () => {
  it('muestra los filtros que existen y los avisos, marcados como publicidad', async () => {
    renderGuide();
    expect(await screen.findByText('Grabados Rosario')).toBeInTheDocument();
    expect(screen.getByText('Publicidad', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Santa Fe (2)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chapitas y grabados' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Otros servicios' })).toBeNull(); // categorías sin avisos no se ofrecen
    expect(screen.getByText(/no los recomienda ni se responsabiliza/)).toBeInTheDocument();
    expect(lastSearch()).toMatchObject({ province: null, city: null, postal: null, category: null });
  });

  it('al escribir ofrece sugerencias de lugares con avisos y filtrar por la elegida', async () => {
    vi.mocked(api.suggest).mockResolvedValue([{ kind: 'city', label: 'Rosario (Santa Fe)', province: 'Santa Fe', city: 'Rosario', postal: null, count: 2 }]);
    renderGuide();
    await screen.findByText('Grabados Rosario');
    await userEvent.type(screen.getByRole('combobox'), 'ros');
    const option = await screen.findByRole('option', { name: /Rosario \(Santa Fe\)/ });
    expect(option).toHaveTextContent('Ciudad · 2 avisos');
    await userEvent.click(option);
    await waitFor(() => expect(lastSearch()).toMatchObject({ city: 'Rosario', province: 'Santa Fe' }));
    expect(screen.getByTestId('place-chip')).toHaveTextContent('Rosario (Santa Fe)');
    await userEvent.click(screen.getByRole('button', { name: 'Quitar el lugar elegido' }));
    await waitFor(() => expect(lastSearch()).toMatchObject({ city: null, province: null }));
  });

  it('se navega con el teclado y no sugiere con menos de 2 letras', async () => {
    vi.mocked(api.suggest).mockResolvedValue([
      { kind: 'province', label: 'Santa Fe', province: 'Santa Fe', city: null, postal: null, count: 3 },
      { kind: 'city', label: 'Santa Fe (Santa Fe)', province: 'Santa Fe', city: 'Santa Fe', postal: null, count: 1 },
    ]);
    renderGuide();
    await screen.findByText('Grabados Rosario');
    const box = screen.getByRole('combobox');
    await userEvent.type(box, 's');
    await new Promise((r) => setTimeout(r, 300));
    expect(api.suggest).not.toHaveBeenCalled();
    await userEvent.type(box, 'a');
    await screen.findAllByRole('option');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    await waitFor(() => expect(lastSearch()).toMatchObject({ city: 'Santa Fe', province: 'Santa Fe' }));
  });

  it('un código postal escrito (4 números) y Enter filtra por código postal', async () => {
    renderGuide();
    await screen.findByText('Grabados Rosario');
    await userEvent.type(screen.getByRole('combobox'), '2000{Enter}');
    await waitFor(() => expect(lastSearch()).toMatchObject({ postal: '2000', city: null }));
  });

  it('filtra por categoría y por provincia con los botones', async () => {
    renderGuide();
    await screen.findByText('Grabados Rosario');
    await userEvent.click(screen.getByRole('button', { name: 'Forrajerías y alimentos' }));
    await waitFor(() => expect(lastSearch().category).toBe('forrajeria'));
    expect(screen.getByRole('button', { name: 'Forrajerías y alimentos' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Entre Ríos (1)' }));
    await waitFor(() => expect(lastSearch()).toMatchObject({ province: 'Entre Ríos', category: 'forrajeria' }));
  });

  it('un enlace con filtros (desde el QR) llega con la búsqueda ya aplicada', async () => {
    renderGuide('/guia?categoria=chapitas&provincia=Santa%20Fe');
    await screen.findByText('Grabados Rosario');
    expect(lastSearch()).toMatchObject({ category: 'chapitas', province: 'Santa Fe' });
  });

  it('separa los que envían a todo el país de los locales', async () => {
    searchMock.mockResolvedValue({ total: 2, items: [ad(), ad({ id: 'a2', name: 'Chapas Litoral', ships_nationwide: true, local: false, city: 'Paraná', province: 'Entre Ríos' })] });
    renderGuide('/guia?ciudad=Rosario');
    const heading = await screen.findByRole('heading', { name: 'Envían a todo el país' });
    expect(within(heading.closest('section')!).getByText('Chapas Litoral')).toBeInTheDocument();
    expect(screen.getByText('Grabados Rosario').closest('section')).toBeNull();
  });

  it('sin resultados lo explica y ofrece ver todo', async () => {
    searchMock.mockResolvedValue({ total: 0, items: [] });
    renderGuide('/guia?ciudad=Ushuaia');
    expect(await screen.findByText(/Todavía no hay avisos para Ushuaia/)).toBeInTheDocument();
    searchMock.mockResolvedValue({ total: 1, items: [ad()] });
    await userEvent.click(screen.getByRole('button', { name: 'Ver todos los avisos' }));
    await waitFor(() => expect(lastSearch()).toMatchObject({ city: null }));
  });

  it('muestra un mensaje claro ante demasiadas consultas o fallas', async () => {
    searchMock.mockRejectedValue(new api.DirectoryError('rate_limited'));
    renderGuide();
    expect(await screen.findByText(/muchas consultas seguidas/)).toBeInTheDocument();
  });

  it('"Mostrar más" pide la página siguiente', async () => {
    searchMock.mockResolvedValueOnce({ total: 3, items: [ad()] }).mockResolvedValueOnce({ total: 3, items: [ad({ id: 'a9', name: 'Otro aviso' })] });
    renderGuide();
    await screen.findByText('Grabados Rosario');
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar más' }));
    expect(await screen.findByText('Otro aviso')).toBeInTheDocument();
    expect(lastSearch().offset).toBe(1);
  });

  it('la invitación a publicitar solo aparece si hay un contacto configurado', async () => {
    renderGuide();
    await screen.findByText('Grabados Rosario');
    expect(screen.queryByText(/Tenés un emprendimiento/)).toBeNull();
    expect(advertiseLink('')).toBeNull();
    expect(advertiseLink('texto raro')).toBeNull();
    expect(advertiseLink('hola@huella.ar')?.href).toMatch(/^mailto:hola@huella\.ar/);
    expect(advertiseLink('+5493415551234')?.href).toMatch(/^https:\/\/wa\.me\/5493415551234\?text=/);
  });
});

describe('tarjeta de aviso', () => {
  it('trae llamar, WhatsApp, mapa y sitio web con los atributos de seguridad correctos', () => {
    render(<AdCard ad={ad()} />);
    expect(screen.getByRole('link', { name: /Llamar/ })).toHaveAttribute('href', 'tel:+5493415551234');
    expect(screen.getByRole('link', { name: /WhatsApp/ })).toHaveAttribute('href', expect.stringMatching(/^https:\/\/wa\.me\/5493415551234\?text=/));
    const map = screen.getByRole('link', { name: /Ver en el mapa/ });
    expect(map.getAttribute('href')).toContain('C%C3%B3rdoba%201234%2C%20Rosario%2C%20Santa%20Fe%2C%20Argentina');
    expect(map).toHaveAttribute('rel', 'noopener noreferrer');
    const web = screen.getByRole('link', { name: 'Sitio web' });
    expect(web.getAttribute('rel')).toMatch(/nofollow/);
    expect(web.getAttribute('rel')).toMatch(/sponsored/);
    expect(web).toHaveAttribute('target', '_blank');
  });
  it('sin WhatsApp no hay botón; el mapa usa las coordenadas cuando existen', () => {
    render(<AdCard ad={ad({ whatsapp: false, latitude: -32.9442, longitude: -60.6505, website: null })} />);
    expect(screen.queryByRole('link', { name: /WhatsApp/ })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Sitio web' })).toBeNull();
    expect(screen.getByRole('link', { name: /Ver en el mapa/ })).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=-32.9442,-60.6505');
  });
  it('los datos cargados se muestran como texto y un sitio sin https no se enlaza', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const { container } = render(<AdCard ad={ad({ name: evil, description: evil, website: 'javascript:alert(1)' })} />);
    expect(container.querySelector('img[src="x"]')).toBeNull();
    expect(container.querySelector('[onerror]')).toBeNull();
    expect(screen.getAllByText(evil).length).toBeGreaterThan(0);
    expect(container.querySelector('a[href^="javascript"]')).toBeNull();
  });
});

describe('mapas y coordenadas', () => {
  it('mapsUrl usa coordenadas o, si no hay, la dirección completa', () => {
    expect(mapsUrl({ address: 'X 1', city: 'Y', province: 'Z', latitude: 1.5, longitude: -2 })).toBe('https://www.google.com/maps/search/?api=1&query=1.5,-2');
    expect(mapsUrl({ address: 'San Martín 100', city: 'Paraná', province: 'Entre Ríos' })).toContain('San%20Mart%C3%ADn%20100%2C%20Paran%C3%A1%2C%20Entre%20R%C3%ADos%2C%20Argentina');
  });
  it('parseCoordinates entiende los formatos habituales y rechaza lo raro', () => {
    expect(parseCoordinates('-32.9442, -60.6505')).toEqual({ lat: -32.9442, lng: -60.6505 });
    expect(parseCoordinates('(-32.9442 -60.6505)')).toEqual({ lat: -32.9442, lng: -60.6505 });
    expect(parseCoordinates('-32,9442; -60,6505')).toEqual({ lat: -32.9442, lng: -60.6505 });
    expect(parseCoordinates('  ')).toBeNull();
    for (const bad of ['abc', '95, 10', '10, 200', '1, 2, 3', '12']) expect(parseCoordinates(bad), bad).toBe('invalid');
  });
});

describe('formulario de avisos: validación y fechas', () => {
  const ok = { ...emptyAdForm(), business_name: 'Grabados', province: 'Santa Fe', city: 'Rosario', address: 'Córdoba 1', postal_code: '2000', phone: '+54 341 555 1234' };
  it('un formulario completo es válido y el payload queda normalizado', () => {
    expect(validateAdForm(ok)).toEqual({});
    const p = formToPayload({ ...ok, coordinates: '-32.9, -60.6', website: '', description: ' ' }, null);
    expect(p).toMatchObject({ phone_e164: '+543415551234', latitude: -32.9, longitude: -60.6, website: null, description: null, logo_path: null });
  });
  it('marca cada campo inválido', () => {
    const e = validateAdForm({ ...ok, business_name: 'X', province: '', postal_code: '20000', phone: '341', website: 'http://x.com', coordinates: 'zzz', valid_until: '' });
    expect(Object.keys(e).sort()).toEqual(['business_name', 'coordinates', 'phone', 'postal_code', 'province', 'valid_until', 'website']);
  });
  it('suma meses de calendario sin pasarse de fin de mes', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
    expect(addMonths('2026-12-10', 12)).toBe('2027-12-10');
  });
  it('renovar cuenta desde el vencimiento si sigue vigente y desde hoy si ya venció', () => {
    expect(renewedUntil('2026-12-20', 1, '2026-12-10')).toBe('2027-01-20');
    expect(renewedUntil('2026-11-01', 1, '2026-12-10')).toBe('2027-01-10');
  });
});

describe('coherencia con la base de datos', () => {
  const sql = readFileSync('supabase/migrations/0009_directory.sql', 'utf8');
  it('las 24 provincias de la app son las de la base', () => {
    const arr = /ar_provinces\(\)[\s\S]*?select array\[([\s\S]*?)\]/.exec(sql)![1];
    const db = [...arr.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(db).toHaveLength(24);
    expect([...PROVINCES]).toEqual(db);
  });
  it('las categorías de la app son las cargadas en la base', () => {
    const rows = [...sql.matchAll(/\('([a-z-]+)',\s+'([^']+)',\s+\d+\)/g)].map((m) => ({ slug: m[1], name: m[2] }));
    expect(AD_CATEGORIES.map((c) => ({ ...c }))).toEqual(rows);
  });
  it('ninguna función pública de la guía queda al alcance de anon o de usuarios', () => {
    expect(sql).toMatch(/grant execute on function public\.directory_facets\(\), public\.directory_suggest\(text\),\s+public\.directory_search\([^)]*\) to service_role/);
    expect(sql).not.toMatch(/grant [^;]*\bto\b[^;]*\banon\b/);
  });
  it('los errores de campo del servidor se traducen a un mensaje con el nombre del campo', () => {
    expect(humanizeError({ message: 'invalid_value:postal_code' })).toBe('Revisá este dato: Código postal.');
    expect(humanizeError({ message: 'invalid_value:valid_until' })).toContain('Vigente hasta');
  });
});

/* ----------------------------- Administración ----------------------------- */
const row = (over: Partial<AdminAd> = {}): AdminAd => ({
  id: 'ad-1', business_name: 'Grabados Rosario', category: 'chapitas', category_name: 'Chapitas y grabados', description: null, services: null,
  address: 'Córdoba 1234', city: 'Rosario', province: 'Santa Fe', postal_code: '2000', phone_e164: '+5493415551234', whatsapp: true, website: null,
  latitude: null, longitude: null, ships_nationwide: false, logo_path: null, active: true, valid_until: '2099-01-10', admin_note: 'Pagó el 05/12',
  state: 'live', days_left: 20, created_at: '2026-12-01T10:00:00Z', total_count: 1, ...over,
});

type H = Record<string, (a: Record<string, unknown>) => unknown>;
let handlers: H = {};
const rpcCalls = (fn: string) => rpcMock.mock.calls.filter(([f]) => f === fn).map(([, a]) => a as Record<string, unknown>);

function renderAdmin(path = '/admin/guia') {
  authMock.session = { user: { id: 'admin-1', email: 'admin@test.local' } };
  rpcMock.mockReset();
  rpcMock.mockImplementation(async (fn: string, args: Record<string, unknown> = {}) => {
    if (fn === 'is_admin') return { data: true, error: null };
    const out = handlers[fn]?.(args) ?? null;
    if (out && typeof out === 'object' && '__error' in out) return { data: null, error: { message: (out as { __error: string }).__error } };
    return { data: out, error: null };
  });
  return render(<MemoryRouter initialEntries={[path]}><AuthProvider><Routes><Route path="/admin/guia" element={<AdminDirectory />} /></Routes></AuthProvider></MemoryRouter>);
}

describe('administración de la guía', () => {
  beforeEach(() => { handlers = {}; });

  it('lista los avisos con su estado, vigencia y la nota interna', async () => {
    handlers.admin_list_ads = () => [row(), row({ id: 'ad-2', business_name: 'Forrajería Sur', state: 'expired', days_left: -5, valid_until: '2026-12-01', admin_note: null })];
    renderAdmin();
    expect(await screen.findByText('Grabados Rosario')).toBeInTheDocument();
    expect(screen.getByText('VIGENTE')).toBeInTheDocument();
    expect(screen.getByText('VENCIDO')).toBeInTheDocument();
    expect(screen.getByText(/Pagó el 05\/12/)).toBeInTheDocument();
    expect(screen.getByText('quedan 20 d')).toBeInTheDocument();
  });

  it('"Renovar +1 mes" envía el mismo aviso con la nueva fecha', async () => {
    handlers.admin_list_ads = () => [row({ valid_until: '2099-01-31' })];
    handlers.admin_save_ad = () => 'ad-1';
    renderAdmin();
    await userEvent.click(await screen.findByRole('button', { name: 'Renovar +1 mes' }));
    await waitFor(() => expect(rpcCalls('admin_save_ad')).toHaveLength(1));
    const call = rpcCalls('admin_save_ad')[0] as { p_id: string; p_data: Record<string, unknown> };
    expect(call.p_id).toBe('ad-1');
    expect(call.p_data).toMatchObject({ valid_until: '2099-02-28', business_name: 'Grabados Rosario', active: true, phone_e164: '+5493415551234', admin_note: 'Pagó el 05/12' });
    expect(await screen.findByText('Renovado por un mes.')).toBeInTheDocument();
  });

  it('pausar conserva todos los datos y solo cambia "active"', async () => {
    handlers.admin_list_ads = () => [row()];
    handlers.admin_save_ad = () => 'ad-1';
    renderAdmin();
    await userEvent.click(await screen.findByRole('button', { name: 'Pausar' }));
    await waitFor(() => expect(rpcCalls('admin_save_ad')).toHaveLength(1));
    expect((rpcCalls('admin_save_ad')[0].p_data as Record<string, unknown>)).toMatchObject({ active: false, valid_until: '2099-01-10', city: 'Rosario' });
  });

  it('eliminar pide confirmación y llama a la función de borrado', async () => {
    handlers.admin_list_ads = () => [row()];
    handlers.admin_delete_ad = () => null;
    renderAdmin();
    await userEvent.click(await screen.findByRole('button', { name: 'Eliminar' }));
    expect(rpcCalls('admin_delete_ad')).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Sí, eliminar' }));
    await waitFor(() => expect(rpcCalls('admin_delete_ad')).toEqual([{ p_id: 'ad-1' }]));
  });

  it('el formulario de alta valida antes de enviar y marca los campos', async () => {
    handlers.admin_list_ads = () => [];
    renderAdmin();
    await userEvent.click(await screen.findByRole('button', { name: '+ Nuevo aviso' }));
    await userEvent.click(screen.getByRole('button', { name: 'Crear aviso' }));
    expect(await screen.findByText('Revisá los campos marcados.')).toBeInTheDocument();
    expect(screen.getByText('Elegí una provincia.')).toBeInTheDocument();
    expect(screen.getByText(/Código postal corto/)).toBeInTheDocument();
    expect(rpcCalls('admin_save_ad')).toHaveLength(0);
  });

  it('alta completa: envía los datos normalizados, incluidas las coordenadas pegadas de Google Maps', async () => {
    handlers.admin_list_ads = () => [];
    handlers.admin_save_ad = () => 'x';
    renderAdmin();
    await userEvent.click(await screen.findByRole('button', { name: '+ Nuevo aviso' }));
    const form = within(screen.getByRole('region', { name: 'Nuevo aviso' }));
    await userEvent.type(form.getByLabelText(/Nombre del emprendimiento/), 'Chapas Litoral');
    await userEvent.type(form.getByLabelText(/^Dirección/), 'San Martín 100');
    await userEvent.type(form.getByLabelText(/^Ciudad/), 'Paraná');
    await userEvent.selectOptions(form.getByLabelText(/^Provincia/), 'Entre Ríos');
    await userEvent.type(form.getByLabelText(/Código postal/), '3100');
    await userEvent.type(form.getByLabelText(/^Teléfono/), '+54 343 422 1234');
    await userEvent.type(form.getByLabelText(/Coordenadas/), '-31.7333, -60.5297');
    await userEvent.click(form.getByLabelText(/Envía a todo el país/));
    await userEvent.click(form.getByRole('button', { name: '+3 meses' }));
    await userEvent.click(form.getByRole('button', { name: 'Crear aviso' }));
    await waitFor(() => expect(rpcCalls('admin_save_ad')).toHaveLength(1));
    const { p_id, p_data } = rpcCalls('admin_save_ad')[0] as { p_id: string; p_data: Record<string, unknown> };
    expect(p_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(p_data).toMatchObject({ business_name: 'Chapas Litoral', city: 'Paraná', province: 'Entre Ríos', postal_code: '3100', phone_e164: '+543434221234', latitude: -31.7333, longitude: -60.5297, ships_nationwide: true, active: true, logo_path: null });
    expect(String(p_data.valid_until)).toBe(addMonths(addMonths(emptyAdForm().valid_until, 3), 0));
    expect(await screen.findByText('Aviso creado.')).toBeInTheDocument();
  });

  it('un rechazo del servidor se explica con el nombre del campo', async () => {
    handlers.admin_list_ads = () => [row()];
    handlers.admin_save_ad = () => ({ __error: 'invalid_value:website' });
    renderAdmin();
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    expect(await screen.findByText('Revisá este dato: Sitio web.')).toBeInTheDocument();
  });
});
