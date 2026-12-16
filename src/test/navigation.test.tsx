import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { authMock, rpcMock, supabaseMock } from './supabaseMock';

vi.mock('../lib/supabase', () => ({ supabase: supabaseMock }));

import { AuthProvider } from '../lib/auth';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import PanelLayout from '../pages/panel/PanelLayout';
import AdminLayout from '../pages/admin/AdminLayout';
import { PetPhoto } from '../components/PetPhoto';
import { HeroArt } from '../components/HeroArt';
import { HowRegister, HowScan, HowTag } from '../components/illustrations';
import { photo } from '../lib/photos';

beforeEach(() => {
  authMock.session = null;
  rpcMock.mockReset();
  rpcMock.mockImplementation(async (fn: string) => ({ data: fn === 'is_admin' ? true : null, error: null }));
});

const app = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <AuthProvider>
      <Routes>
        <Route path="/" element={<main><SiteHeader /><section id="como-funciona">COMO-FUNCIONA</section><section id="preguntas">PREGUNTAS</section><SiteFooter /></main>} />
        <Route path="/guia" element={<main><SiteHeader /><h1>GUIA</h1><SiteFooter /></main>} />
      </Routes>
    </AuthProvider>
  </MemoryRouter>,
);

describe('las secciones de la portada se ofrecen en todas las páginas públicas', () => {
  it('en la guía el menú sigue mostrando Cómo funciona, Beneficios y Preguntas frecuentes', () => {
    app('/guia');
    const nav = within(screen.getByRole('navigation', { name: 'Principal' }));
    for (const name of ['Cómo funciona', 'Beneficios', 'Preguntas frecuentes']) expect(nav.getByRole('button', { name })).toBeInTheDocument();
    expect(nav.getByRole('link', { name: 'Guía de servicios' })).toHaveAttribute('aria-current', 'page');
  });
  it('desde la guía, "Cómo funciona" vuelve a la portada y baja a esa sección', async () => {
    const spy = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    app('/guia');
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Principal' })).getByRole('button', { name: 'Cómo funciona' }));
    expect(await screen.findByText('COMO-FUNCIONA')).toBeInTheDocument();
    await waitFor(() => expect(spy).toHaveBeenCalled());
    spy.mockRestore();
  });
  it('el pie de página también ofrece las secciones fuera de la portada', async () => {
    app('/guia');
    const foot = within(screen.getByRole('contentinfo'));
    for (const name of ['Cómo funciona', 'Beneficios', 'Preguntas frecuentes']) expect(foot.getByRole('button', { name })).toBeInTheDocument();
    expect(foot.getByRole('link', { name: 'Guía de servicios' })).toBeInTheDocument();
  });
});

describe('acceso a la guía desde el panel y la administración', () => {
  it('el panel la ofrece en la barra de navegación, y en el menú de la cuenta', async () => {
    authMock.session = { user: { id: 'u1', email: 'u@test.local' } };
    render(<MemoryRouter initialEntries={['/panel']}><AuthProvider><Routes><Route path="/panel" element={<PanelLayout />}><Route index element={<div>LISTA</div>} /></Route></Routes></AuthProvider></MemoryRouter>);
    await screen.findByText('LISTA');
    const guide = screen.getAllByRole('link', { name: /Guía/ }).filter((a) => a.getAttribute('href') === '/guia');
    expect(guide.length).toBeGreaterThanOrEqual(2); // barra de escritorio + barra inferior
    await userEvent.click(screen.getByRole('button', { name: 'Menú de la cuenta' }));
    expect(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Guía de servicios' })).toHaveAttribute('href', '/guia');
  });
  it('la administración enlaza a la guía pública', async () => {
    authMock.session = { user: { id: 'u1', email: 'u@test.local' } };
    render(<MemoryRouter initialEntries={['/admin']}><AuthProvider><Routes><Route path="/admin" element={<AdminLayout />}><Route index element={<div>RESUMEN</div>} /></Route></Routes></AuthProvider></MemoryRouter>);
    await screen.findByText('RESUMEN');
    expect(screen.getByRole('link', { name: /Ver guía pública/ })).toHaveAttribute('href', '/guia');
  });
});

describe('imágenes', () => {
  it('sin foto, una mascota perro o gato muestra su ilustración; otras especies, la huella', () => {
    const { container, rerender } = render(<PetPhoto path={null} alt="Luna" species="Perro" />);
    expect(container.querySelector('svg ellipse')).toBeTruthy(); // la cara del perro tiene óvalos; la huella no
    rerender(<PetPhoto path={null} alt="Kiwi" species="Loro" />);
    expect(container.querySelector('svg ellipse')).toBeNull();
    expect(container.querySelectorAll('svg circle')).toHaveLength(4); // huella: 4 almohadillas
    rerender(<PetPhoto path={null} alt="Milo" species="Gato" />);
    expect(container.querySelector('svg ellipse')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Milo (sin foto)' })).toBeInTheDocument();
  });
  it('la portada muestra las ilustraciones cuando no hay fotos cargadas, con texto alternativo', () => {
    expect(photo('hero')).toBeNull();
    render(<HeroArt />);
    expect(screen.getByRole('img', { name: /perro con una chapita/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /gato/i })).toBeInTheDocument();
    expect(screen.getByText('QR universal')).toBeInTheDocument();
  });
  it('las ilustraciones de "Cómo funciona" son decorativas (ocultas a lectores de pantalla)', () => {
    const { container } = render(<><HowRegister /><HowTag /><HowScan /></>);
    const svgs = container.querySelectorAll('svg');
    expect(svgs).toHaveLength(3);
    svgs.forEach((s) => expect(s).toHaveAttribute('aria-hidden', 'true'));
  });
});
