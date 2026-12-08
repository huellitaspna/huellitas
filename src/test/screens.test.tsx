import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { authMock, supabaseMock } from './supabaseMock';

vi.mock('../lib/supabase', () => ({ supabase: supabaseMock }));

import { AuthProvider } from '../lib/auth';
import { RequireAuth } from '../components/RequireAuth';
import Landing from '../pages/Landing';
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import { AnimalForm } from '../components/AnimalForm';
import { PhoneForm } from '../components/PhoneForm';

function renderAt(path: string, ui: React.ReactNode, extra?: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path={path} element={ui} />
          <Route path="/panel" element={<div>PANEL</div>} />
          <Route path="/verificar-correo" element={<div>VERIFICAR</div>} />
          <Route path="/login" element={<div>LOGIN</div>} />
          {extra}
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  authMock.session = null;
  Object.values(authMock).forEach((f) => typeof f === 'function' && 'mockReset' in f && (f as ReturnType<typeof vi.fn>).mockReset());
});

describe('Landing', () => {
  it('muestra el mensaje principal, los pasos, beneficios y preguntas frecuentes', () => {
    renderAt('/', <Landing />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Una forma de volver a casa/);
    expect(screen.getByText('1. Registrá su ficha')).toBeInTheDocument();
    expect(screen.getByText('Privacidad protegida')).toBeInTheDocument();
    expect(screen.getByText('¿Es realmente gratis?')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Crear identificación gratis/ })[0]).toHaveAttribute('href', '/registro');
  });
  it('no incluye catálogo, buscador ni directorio de mascotas', () => {
    renderAt('/', <Landing />);
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.queryByText(/adopci/i)).toBeNull();
    expect(screen.queryByText(/directorio de mascotas/i)).toBeNull();
  });
});

describe('RequireAuth', () => {
  it('redirige a /login sin sesión', async () => {
    render(
      <MemoryRouter initialEntries={['/panel']}>
        <AuthProvider>
          <Routes>
            <Route path="/panel" element={<RequireAuth />}><Route index element={<div>SECRETO</div>} /></Route>
            <Route path="/login" element={<div>LOGIN</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('LOGIN')).toBeInTheDocument());
    expect(screen.queryByText('SECRETO')).toBeNull();
  });
  it('deja pasar con sesión', async () => {
    authMock.session = { user: { id: 'u1', email: 'a@b.co' } };
    render(
      <MemoryRouter initialEntries={['/panel']}>
        <AuthProvider>
          <Routes><Route path="/panel" element={<RequireAuth />}><Route index element={<div>SECRETO</div>} /></Route></Routes>
        </AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('SECRETO')).toBeInTheDocument());
  });
});

describe('Login', () => {
  it('valida campos vacíos sin llamar al servidor', async () => {
    renderAt('/login', <Login />);
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/correo y tu contraseña/);
    expect(authMock.signInWithPassword).not.toHaveBeenCalled();
  });
  it('muestra un mensaje claro con credenciales incorrectas', async () => {
    authMock.signInWithPassword.mockResolvedValue({ error: { message: 'Invalid login credentials' } });
    renderAt('/login', <Login />);
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'incorrecta123');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByText('Correo o contraseña incorrectos.')).toBeInTheDocument();
  });
  it('entra al panel con credenciales correctas', async () => {
    authMock.signInWithPassword.mockResolvedValue({ error: null });
    renderAt('/login', <Login />);
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Contraseña'), 'correcta12345');
    await userEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
    await waitFor(() => expect(screen.getByText('PANEL')).toBeInTheDocument());
    expect(authMock.signInWithPassword).toHaveBeenCalledWith(expect.objectContaining({ email: 'a@b.co', password: 'correcta12345' }));
  });
});

describe('Registro', () => {
  async function fill(pw = 'perro12345abc', pw2 = pw, terms = true) {
    await userEvent.type(screen.getByLabelText('Tu nombre'), 'Ana García');
    await userEvent.type(screen.getByLabelText('Correo electrónico'), 'ana@correo.com');
    await userEvent.type(screen.getByLabelText('Contraseña'), pw);
    await userEvent.type(screen.getByLabelText('Repetí la contraseña'), pw2);
    if (terms) await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
  }
  it('rechaza contraseñas débiles, distintas y falta de aceptación', async () => {
    renderAt('/registro', <Register />);
    await fill('corta', 'otra', false);
    expect(await screen.findByText(/al menos 10 caracteres/)).toBeInTheDocument();
    expect(screen.getByText('Las contraseñas no coinciden.')).toBeInTheDocument();
    expect(screen.getByText(/aceptar los términos/)).toBeInTheDocument();
    expect(authMock.signUp).not.toHaveBeenCalled();
  });
  it('registra con nombre en metadata y manda a verificar el correo', async () => {
    authMock.signUp.mockResolvedValue({ data: { session: null }, error: null });
    renderAt('/registro', <Register />);
    await fill();
    await waitFor(() => expect(screen.getByText('VERIFICAR')).toBeInTheDocument());
    const arg = authMock.signUp.mock.calls[0][0];
    expect(arg.email).toBe('ana@correo.com');
    expect(arg.options.data).toEqual({ full_name: 'Ana García' });
    expect(arg.options.emailRedirectTo).toMatch(/#\/panel$/);
  });
});

describe('Formularios', () => {
  it('AnimalForm no envía sin nombre ni especie y muestra errores', async () => {
    const onSubmit = vi.fn();
    render(<AnimalForm compact species={[{ id: 1, slug: 'perro', name_es: 'Perro', species_group: 'mammal', sort_order: 1 }]} submitLabel="Continuar" onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText(/Ingresá un nombre/)).toBeInTheDocument();
    expect(screen.getByText('Elegí la especie.')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it('AnimalForm envía los valores válidos', async () => {
    const onSubmit = vi.fn();
    render(<AnimalForm compact species={[{ id: 1, slug: 'perro', name_es: 'Perro', species_group: 'mammal', sort_order: 1 }]} submitLabel="Continuar" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Nombre'), 'Luna');
    await userEvent.selectOptions(screen.getByLabelText('Especie'), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ name: 'Luna', species_id: '1' });
  });
  it('PhoneForm rechaza números sin código de país y normaliza los válidos', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<PhoneForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Número de teléfono'), '11 1234 5678');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar teléfono' }));
    expect(await screen.findByText(/código de país/)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.clear(screen.getByLabelText('Número de teléfono'));
    await userEvent.type(screen.getByLabelText('Número de teléfono'), '+54 9 11 1234-5678');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar teléfono' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ phone_e164: '+5491112345678', is_whatsapp: true, kind: 'primary' });
  });
});
