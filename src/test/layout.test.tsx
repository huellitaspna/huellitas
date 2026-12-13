import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { authMock, rpcMock, supabaseMock } from './supabaseMock';

vi.mock('../lib/supabase', () => ({ supabase: supabaseMock }));

import { AuthProvider } from '../lib/auth';
import { SiteHeader } from '../components/SiteChrome';
import PanelLayout from '../pages/panel/PanelLayout';
import AdminLayout from '../pages/admin/AdminLayout';
import AdminQr from '../pages/admin/AdminQr';

let isAdmin = true;
beforeEach(() => {
  isAdmin = true;
  authMock.session = { user: { id: 'u1', email: 'u@test.local' } };
  rpcMock.mockReset();
  rpcMock.mockImplementation(async (fn: string) => ({
    data: fn === 'is_admin' ? isAdmin
      : fn === 'admin_list_qr' ? [{ id: 'q1', code_hint: 'Ab3_…yz', status: 'active', status_reason: null, created_at: '2026-11-01T10:00:00Z', suspended_at: null, animal_status: 'lost', species: 'Perro', owner_id: 'u', owner_name: 'Ana', scans_30d: 1, locations_30d: 0, total_count: 1 }]
      : null,
    error: null,
  }));
});

const wrap = (path: string, children: React.ReactNode) => render(<MemoryRouter initialEntries={[path]}><AuthProvider>{children}</AuthProvider></MemoryRouter>);

describe('el logo siempre lleva a la página principal', () => {
  it('en la cabecera pública, con o sin sesión', async () => {
    authMock.session = null;
    wrap('/guia', <SiteHeader />);
    expect(screen.getByRole('link', { name: /página principal/ })).toHaveAttribute('href', '/');
  });
  it('en el panel, aunque la persona haya iniciado sesión', async () => {
    wrap('/panel', <Routes><Route path="/panel" element={<PanelLayout />}><Route index element={<div>LISTA</div>} /></Route></Routes>);
    await screen.findByText('LISTA');
    expect(screen.getByRole('link', { name: /página principal/ })).toHaveAttribute('href', '/');
  });
  it('en la administración', async () => {
    wrap('/admin', <Routes><Route path="/admin" element={<AdminLayout />}><Route index element={<div>RESUMEN</div>} /></Route></Routes>);
    await screen.findByText('RESUMEN');
    expect(screen.getByRole('link', { name: /página principal/ })).toHaveAttribute('href', '/');
  });
});

describe('menú de la cabecera pública (celular)', () => {
  it('se abre y se cierra con el botón y con Escape, y avisa su estado a los lectores de pantalla', async () => {
    authMock.session = null;
    wrap('/', <SiteHeader />);
    const btn = screen.getByRole('button', { name: 'Abrir menú' });
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(btn);
    expect(screen.getByRole('button', { name: 'Cerrar menú' })).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Abrir menú' })).toHaveAttribute('aria-expanded', 'false');
  });
  it('un enlace de sección lo cierra y avisa a la página', async () => {
    authMock.session = null;
    const onAnchor = vi.fn();
    wrap('/', <SiteHeader anchors={[{ id: 'beneficios', label: 'Beneficios' }]} onAnchor={onAnchor} />);
    await userEvent.click(screen.getByRole('button', { name: 'Abrir menú' }));
    await userEvent.click(screen.getByRole('button', { name: 'Beneficios' }));
    expect(onAnchor).toHaveBeenCalledWith('beneficios');
    expect(screen.getByRole('button', { name: 'Abrir menú' })).toHaveAttribute('aria-expanded', 'false');
  });
  it('con sesión ofrece "Ir a mi panel"; sin sesión, iniciar sesión y crear cuenta', async () => {
    wrap('/', <SiteHeader />);
    expect(await screen.findByRole('link', { name: 'Ir a mi panel' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Iniciar sesión' })).toBeNull();
    authMock.session = null;
    wrap('/', <SiteHeader />);
    expect(await screen.findByRole('link', { name: 'Iniciar sesión' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Crear cuenta gratis' })).toBeInTheDocument();
  });
});

describe('menú de la cuenta en el panel (celular)', () => {
  const panel = () => wrap('/panel', <Routes><Route path="/panel" element={<PanelLayout />}><Route index element={<div>LISTA</div>} /></Route></Routes>);
  it('ofrece soporte, administración (solo a administradores) y cerrar sesión', async () => {
    panel();
    await screen.findByText('LISTA');
    await userEvent.click(screen.getByRole('button', { name: 'Menú de la cuenta' }));
    const menu = within(screen.getByRole('menu'));
    expect(menu.getByRole('menuitem', { name: 'Soporte' })).toBeInTheDocument();
    await waitFor(() => expect(menu.getByRole('menuitem', { name: 'Administración' })).toBeInTheDocument());
    expect(menu.getByRole('menuitem', { name: 'Cerrar sesión' })).toBeInTheDocument();
  });
  it('un usuario común no ve Administración', async () => {
    isAdmin = false;
    panel();
    await screen.findByText('LISTA');
    await userEvent.click(screen.getByRole('button', { name: 'Menú de la cuenta' }));
    expect(within(screen.getByRole('menu')).queryByRole('menuitem', { name: 'Administración' })).toBeNull();
  });
  it('se cierra con Escape', async () => {
    panel();
    await screen.findByText('LISTA');
    await userEvent.click(screen.getByRole('button', { name: 'Menú de la cuenta' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('tablas de administración en celular', () => {
  it('cada celda lleva su rótulo (se muestra al convertir la fila en tarjeta)', async () => {
    wrap('/admin/qr', <Routes><Route path="/admin/qr" element={<AdminQr />} /></Routes>);
    const row = (await screen.findByText('Ab3_…yz')).closest('tr')!;
    const cells = [...row.querySelectorAll('td')];
    expect(cells.length).toBe(8);
    for (const td of cells) expect(td.getAttribute('data-label'), td.textContent ?? '').toBeTruthy();
  });
});

/* Controles sobre el CSS: evitan clases de errores que ya ocurrieron */
function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? cssFiles(p) : p.endsWith('.css') ? [p] : [];
  });
}
const FILES = cssFiles('src');
const strip = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('calidad del CSS', () => {
  it('ninguna columna de una grilla tiene un ancho mínimo fijo mayor a 200 px (desborda en celulares de 320 px)', () => {
    const offenders: string[] = [];
    for (const f of FILES) for (const m of strip(readFileSync(f, 'utf8')).matchAll(/(?<!min\(100%, )minmax\((\d+)px/g)) if (Number(m[1]) > 200) offenders.push(`${f}: minmax(${m[1]}px`);
    expect(offenders).toEqual([]);
  });
  it('los módulos CSS no apuntan a clases globales sin :global (la regla no se aplicaría)', () => {
    const offenders: string[] = [];
    for (const f of FILES.filter((x) => x.endsWith('.module.css'))) {
      for (const m of strip(readFileSync(f, 'utf8')).matchAll(/[>~+\s]\.(btn|field|badge|input|select|chip|check)\b/g)) offenders.push(`${f}: ${m[0].trim()}`);
    }
    expect(offenders).toEqual([]);
  });
  it('el contenedor y los botones táctiles respetan los mínimos de accesibilidad', () => {
    const ui = readFileSync('src/styles/ui.css', 'utf8');
    expect(ui).toMatch(/\.container[\s\S]*env\(safe-area-inset-left\)/);
    expect(ui).toMatch(/pointer: coarse[\s\S]*\.btn-sm \{ min-height: 44px/);
    expect(ui).toMatch(/\.form-grid \{[^}]*minmax\(min\(100%, 240px\), 1fr\)/);
    expect(ui).toMatch(/\.input, \.select, \.textarea \{[^}]*font: 500 16px/); // 16 px evita el zoom automático de iOS
  });
  it('las tablas de administración se convierten en tarjetas en celular', () => {
    const css = readFileSync('src/pages/admin/Admin.module.css', 'utf8');
    expect(css).toMatch(/@media \(max-width: 760px\)[\s\S]*attr\(data-label\)/);
  });
});
