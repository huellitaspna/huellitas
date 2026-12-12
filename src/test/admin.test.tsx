import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { authMock, rpcMock, supabaseMock } from './supabaseMock';

vi.mock('../lib/supabase', () => ({ supabase: supabaseMock }));

import { AuthProvider } from '../lib/auth';
import { RequireAdmin } from '../components/RequireAdmin';
import { AUDIT_LABEL, SETTING_META } from '../lib/adminApi';
import AdminHome from '../pages/admin/AdminHome';
import AdminUsers from '../pages/admin/AdminUsers';
import AdminQr from '../pages/admin/AdminQr';
import AdminSupport from '../pages/admin/AdminSupport';
import AdminSettings from '../pages/admin/AdminSettings';
import { describeDetail } from '../pages/admin/AdminAudit';
import { BarChart } from '../pages/admin/parts';
import Support from '../pages/panel/Support';

type Handler = (args: Record<string, unknown>) => unknown | { __error: string };
let handlers: Record<string, Handler> = {};
const calls = () => rpcMock.mock.calls.filter(([fn]) => fn !== 'is_admin');

beforeEach(() => {
  handlers = {};
  authMock.session = { user: { id: 'admin-1', email: 'admin@test.local' } };
  rpcMock.mockReset();
  rpcMock.mockImplementation(async (fn, args = {}) => {
    if (fn === 'is_admin') return { data: handlers.is_admin ? handlers.is_admin(args) : true, error: null };
    const h = handlers[fn];
    const out = h ? h(args) : null;
    if (out && typeof out === 'object' && '__error' in (out as object)) return { data: null, error: { message: (out as { __error: string }).__error } };
    return { data: out, error: null };
  });
});

function at(path: string, ui: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path={path} element={ui} />
          <Route path="/panel" element={<div>PANEL</div>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

const STATS = {
  generated_at: '2026-12-09T12:00:00Z',
  users: { total: 42, new_7d: 5, new_30d: 17, suspended: 2 },
  animals: { total: 60, new_7d: 6, new_30d: 21, by_status: { active: 50, lost: 7, found: 2, deceased: 1 }, by_species: [{ name: 'Perro', count: 35 }, { name: 'Gato', count: 25 }] },
  lost: { now: 7, declared_7d: 3, declared_30d: 11 },
  reunions_declared: { d7: 2, d30: 6, total: 19 },
  qr: { active: 58, replaced: 4, suspended: 1 },
  activity: { scans_7d: 120, scans_30d: 480, locations_7d: 4, locations_30d: 9 },
  operations: { open_tickets: 3, errors_24h: 1, errors_7d: 8 },
  series: { days: ['2026-12-08', '2026-12-09'], new_animals: [1, 2], lost_declared: [0, 1], scans: [10, 30] },
};

describe('acceso al panel de administración', () => {
  it('un usuario común es redirigido a su panel', async () => {
    handlers.is_admin = () => false;
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider><Routes>
          <Route path="/admin" element={<RequireAdmin />}><Route index element={<div>SECRETO ADMIN</div>} /></Route>
          <Route path="/panel" element={<div>PANEL</div>} />
        </Routes></AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('PANEL')).toBeInTheDocument());
    expect(screen.queryByText('SECRETO ADMIN')).toBeNull();
  });
  it('un administrador entra', async () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider><Routes><Route path="/admin" element={<RequireAdmin />}><Route index element={<div>SECRETO ADMIN</div>} /></Route></Routes></AuthProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText('SECRETO ADMIN')).toBeInTheDocument());
  });
});

describe('resumen', () => {
  it('muestra los totales y aclara que los reencuentros son declarados y no verificados', async () => {
    handlers.admin_stats = () => STATS;
    at('/admin', <AdminHome />);
    expect(await screen.findByText('Reencuentros declarados')).toBeInTheDocument();
    expect(screen.getByLabelText('Usuarios')).toHaveTextContent('42');
    expect(screen.getByLabelText('Animales')).toHaveTextContent('60');
    expect(screen.getByLabelText('Perdidos')).toHaveTextContent('7');
    expect(screen.getByLabelText('Reencuentros declarados')).toHaveTextContent('19');
    expect(screen.getByLabelText('Reencuentros declarados')).toHaveTextContent(/no verifica devoluciones/i);
    expect(screen.getByLabelText('Códigos QR')).toHaveTextContent('58');
    expect(screen.getByText('Perro')).toBeInTheDocument();
    expect(screen.getAllByRole('img').length).toBeGreaterThanOrEqual(3); // gráficos con texto alternativo
  });
  it('muestra un mensaje claro si la consulta falla', async () => {
    handlers.admin_stats = () => ({ __error: 'not_authorized' });
    at('/admin', <AdminHome />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/permiso/i);
  });
});

const USERS = [
  { id: 'admin-1', full_name: 'Yo Admin', email: 'admin@test.local', account_status: 'active', is_admin: true, animals_count: 0, created_at: '2026-10-01T10:00:00Z', last_sign_in_at: null, total_count: 3 },
  { id: 'u-ana', full_name: 'Ana', email: 'ana@test.local', account_status: 'active', is_admin: false, animals_count: 2, created_at: '2026-11-01T10:00:00Z', last_sign_in_at: '2026-12-01T10:00:00Z', total_count: 3 },
  { id: 'u-bea', full_name: 'Bea', email: 'bea@test.local', account_status: 'suspended', is_admin: false, animals_count: 0, created_at: '2026-11-02T10:00:00Z', last_sign_in_at: null, total_count: 3 },
];

describe('usuarios', () => {
  it('no ofrece acciones sobre administradores ni sobre uno mismo', async () => {
    handlers.admin_list_users = () => USERS;
    at('/admin/usuarios', <AdminUsers />);
    const row = (await screen.findByText('Yo Admin')).closest('tr')!;
    expect(within(row).queryByRole('button')).toBeNull();
    expect(within(screen.getByText('Ana').closest('tr')!).getByRole('button', { name: 'Suspender' })).toBeInTheDocument();
    expect(within(screen.getByText('Bea').closest('tr')!).getByRole('button', { name: 'Reactivar' })).toBeInTheDocument();
  });
  it('suspender exige un motivo y lo envía junto con la acción', async () => {
    handlers.admin_list_users = () => USERS;
    handlers.admin_set_account_status = () => null;
    at('/admin/usuarios', <AdminUsers />);
    const row = (await screen.findByText('Ana')).closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Suspender' }));
    await userEvent.click(screen.getByRole('button', { name: 'Suspender', hidden: false }));
    expect(await screen.findByText(/al menos 3 caracteres/)).toBeInTheDocument();
    expect(calls().some(([fn]) => fn === 'admin_set_account_status')).toBe(false);
    await userEvent.type(screen.getByLabelText(/Motivo/), 'Uso indebido reiterado');
    await userEvent.click(screen.getByRole('button', { name: 'Suspender' }));
    await waitFor(() => expect(calls().find(([fn]) => fn === 'admin_set_account_status')![1]).toEqual({ p_user_id: 'u-ana', p_status: 'suspended', p_reason: 'Uso indebido reiterado' }));
    expect(await screen.findByText(/Se suspendió la cuenta de Ana/)).toBeInTheDocument();
  });
  it('la búsqueda se envía al servidor', async () => {
    handlers.admin_list_users = () => USERS;
    at('/admin/usuarios', <AdminUsers />);
    await screen.findByText('Ana');
    await userEvent.type(screen.getByLabelText('Buscar por nombre o correo'), 'bea');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(calls().some(([fn, a]) => fn === 'admin_list_users' && a?.p_search === 'bea')).toBe(true));
  });
});

const QRS = [
  { id: 'q1', code_hint: 'Ab3_…yz', status: 'active', status_reason: null, created_at: '2026-11-01T10:00:00Z', suspended_at: null, animal_status: 'lost', species: 'Perro', owner_id: 'u-ana', owner_name: 'Ana', scans_30d: 120, locations_30d: 4, total_count: 2 },
  { id: 'q2', code_hint: 'Zz9_…kk', status: 'replaced', status_reason: null, created_at: '2026-10-01T10:00:00Z', suspended_at: null, animal_status: 'active', species: 'Gato', owner_id: 'u-bea', owner_name: 'Bea', scans_30d: 0, locations_30d: 0, total_count: 2 },
];

describe('códigos QR', () => {
  it('muestra el código enmascarado y no permite actuar sobre los reemplazados', async () => {
    handlers.admin_list_qr = () => QRS;
    at('/admin/qr', <AdminQr />);
    expect(await screen.findByText('Ab3_…yz')).toBeInTheDocument();
    expect(within(screen.getByText('Zz9_…kk').closest('tr')!).queryByRole('button')).toBeNull();
    expect(screen.getByText(/enmascarados/)).toBeInTheDocument();
  });
  it('suspender envía el motivo', async () => {
    handlers.admin_list_qr = () => QRS;
    handlers.admin_suspend_qr = () => null;
    at('/admin/qr', <AdminQr />);
    await userEvent.click(within((await screen.findByText('Ab3_…yz')).closest('tr')!).getByRole('button', { name: 'Suspender' }));
    await userEvent.type(screen.getByLabelText(/Motivo/), 'Chapita publicada en redes');
    await userEvent.click(screen.getByRole('button', { name: 'Suspender' }));
    await waitFor(() => expect(calls().find(([fn]) => fn === 'admin_suspend_qr')![1]).toEqual({ p_qr_id: 'q1', p_reason: 'Chapita publicada en redes' }));
  });
  it('muestra el error del servidor al restaurar un código con otro activo', async () => {
    handlers.admin_list_qr = () => [{ ...QRS[0], status: 'suspended' }];
    handlers.admin_restore_qr = () => ({ __error: 'animal_has_active_qr' });
    at('/admin/qr', <AdminQr />);
    await userEvent.click(within((await screen.findByText('Ab3_…yz')).closest('tr')!).getByRole('button', { name: 'Restaurar' }));
    await userEvent.type(screen.getByLabelText(/Motivo/), 'Falsa alarma');
    await userEvent.click(screen.getByRole('button', { name: 'Restaurar' }));
    expect(await screen.findByText(/ya tiene otro código activo/)).toBeInTheDocument();
  });
});

const TICKET = { id: 't1', user_id: 'u-ana', user_name: 'Ana', user_email: 'ana@test.local', subject: 'No puedo descargar el QR', message: 'Me da error al descargar', status: 'open', admin_note: null, created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z', total_count: 1 };

describe('soporte (administración)', () => {
  it('cambiar solo el estado NO toca la respuesta anterior (envía null)', async () => {
    handlers.admin_list_tickets = () => [{ ...TICKET, admin_note: 'Respuesta previa' }];
    handlers.admin_update_ticket = () => null;
    at('/admin/soporte', <AdminSupport />);
    await screen.findByText('No puedo descargar el QR');
    await userEvent.selectOptions(within(screen.getByRole('article')).getByLabelText('Estado'), 'closed');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(calls().find(([fn]) => fn === 'admin_update_ticket')![1]).toEqual({ p_ticket_id: 't1', p_status: 'closed', p_note: null }));
  });
  it('escribir una respuesta la envía', async () => {
    handlers.admin_list_tickets = () => [TICKET];
    handlers.admin_update_ticket = () => null;
    at('/admin/soporte', <AdminSupport />);
    await screen.findByText('No puedo descargar el QR');
    await userEvent.type(screen.getByLabelText('Respuesta para la persona'), 'Ya lo revisamos.');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(calls().find(([fn]) => fn === 'admin_update_ticket')![1]).toMatchObject({ p_note: 'Ya lo revisamos.' }));
  });
  it('el botón Guardar está deshabilitado mientras no haya cambios', async () => {
    handlers.admin_list_tickets = () => [TICKET];
    at('/admin/soporte', <AdminSupport />);
    await screen.findByText('No puedo descargar el QR');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  });
});

describe('parámetros', () => {
  const rows = () => {
    const out: Record<string, unknown>[] = [];
    return out;
  };
  void rows;
  it('valida el rango antes de enviar y guarda valores válidos', async () => {
    const { supabaseMock: sm } = await import('./supabaseMock');
    sm.from.mockImplementationOnce(() => {
      const chain: Record<string, unknown> = {};
      chain.select = () => chain; chain.order = () => chain;
      chain.then = (res: (v: unknown) => void) => res({ data: [{ key: 'max_photos_per_animal', value: 6, updated_at: '2026-12-01T10:00:00Z' }], error: null });
      return chain;
    });
    handlers.admin_update_setting = () => null;
    at('/admin/parametros', <AdminSettings />);
    const input = await screen.findByLabelText('Máximo de fotos por mascota');
    const save = screen.getByRole('button', { name: 'Guardar' });
    expect(save).toBeDisabled();
    await userEvent.clear(input); await userEvent.type(input, '99');
    expect(save).toBeDisabled();
    await userEvent.clear(input); await userEvent.type(input, 'abc');
    expect(save).toBeDisabled();
    await userEvent.clear(input); await userEvent.type(input, '8');
    expect(save).toBeEnabled();
    await userEvent.click(save);
    await waitFor(() => expect(calls().find(([fn]) => fn === 'admin_update_setting')![1]).toEqual({ p_key: 'max_photos_per_animal', p_value: 8 }));
  });
});

describe('coherencia con la base de datos', () => {
  const sql = readFileSync('supabase/migrations/0008_admin.sql', 'utf8');
  it('los límites de los parámetros de la app coinciden con admin_update_setting()', () => {
    const found = [...sql.matchAll(/when '([a-z_]+)'\s+then v_min := (\d+); v_max := (\d+);/g)].map((m) => [m[1], Number(m[2]), Number(m[3])] as const);
    expect(found.length).toBe(Object.keys(SETTING_META).length);
    for (const [key, min, max] of found) expect(SETTING_META[key], key).toMatchObject({ min, max });
  });
  it('toda acción de auditoría que escribe la base tiene etiqueta en la app', () => {
    const actions = [...sql.matchAll(/'((?:account|qr|ticket|setting|ad)\.[a-z]+)'/g)].map((m) => m[1]);
    expect(new Set(actions).size).toBeGreaterThanOrEqual(6);
    for (const a of new Set(actions)) expect(AUDIT_LABEL[a], a).toBeTruthy();
  });
  it('ninguna función de administración queda expuesta a anon', () => {
    for (const m of sql.matchAll(/grant execute on function public\.(admin_\w+)\([^)]*\)\s+to (\w+)/g)) expect(m[2], m[1]).toBe('authenticated');
    expect(sql).not.toMatch(/grant execute[^;]*\bto\b[^;]*\banon\b/);
  });
});

describe('detalle de auditoría y gráficos', () => {
  it('resume el detalle en una línea', () => {
    const base = { id: 1, admin_id: 'a', admin_email: null, target_type: null, target_id: null, created_at: '', total_count: 1 };
    expect(describeDetail({ ...base, action: 'account.suspend', detail: { reason: 'Abuso', from: 'active', to: 'suspended' } })).toBe('Motivo: Abuso · active → suspended');
    expect(describeDetail({ ...base, action: 'setting.update', target_id: 'max_open_tickets', detail: { from: 5, to: 8 } })).toBe('max_open_tickets: 5 → 8');
    expect(describeDetail({ ...base, action: 'x', detail: {} })).toBe('—');
  });
  it('el gráfico tiene descripción accesible y una barra por día', () => {
    const { container } = render(<BarChart title="Escaneos" days={['a', 'b', 'c']} values={[0, 5, 2]} />);
    expect(screen.getByRole('img')).toHaveAccessibleName(/Escaneos: 7 en los últimos 3 días/);
    expect(container.querySelectorAll('rect')).toHaveLength(3);
  });
});

describe('soporte (usuario)', () => {
  it('valida el formulario y no envía datos incompletos', async () => {
    at('/panel/soporte', <Support />);
    await userEvent.click(await screen.findByRole('button', { name: 'Enviar' }));
    expect(await screen.findByText(/asunto de al menos 3/)).toBeInTheDocument();
    expect(screen.getByText(/al menos 10 caracteres/)).toBeInTheDocument();
  });
});
