import { useState, type FormEvent } from 'react';
import { listUsers, setAccountStatus, type AdminUser } from '../../lib/adminApi';
import { useLoad } from '../../lib/useLoad';
import { useAuth } from '../../lib/auth';
import { humanizeError } from '../../lib/errors';
import { fmtDate, fmtDateTime } from '../../lib/format';
import { Alert, Button, PageLoader, TextField } from '../../components/ui';
import { PAGE_SIZE, Pager, ReasonForm } from './parts';
import styles from './Admin.module.css';

export default function AdminUsers() {
  const { user } = useAuth();
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const { data, error, loading, reload } = useLoad(() => listUsers(search, PAGE_SIZE, offset), [search, offset]);
  const [acting, setActing] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  function onSearch(e: FormEvent) { e.preventDefault(); setOffset(0); setSearch(term); }

  async function apply(u: AdminUser, reason: string) {
    const next = u.account_status === 'active' ? 'suspended' : 'active';
    try {
      await setAccountStatus(u.id, next, reason);
      setMsg({ kind: 'success', text: next === 'suspended' ? `Se suspendió la cuenta de ${u.full_name}.` : `Se reactivó la cuenta de ${u.full_name}.` });
      setActing(null);
      reload();
    } catch (e) { setMsg({ kind: 'error', text: humanizeError(e) }); }
  }

  const rows = data ?? [];
  return (
    <>
      <div className={styles.head}><h1>Usuarios</h1></div>
      <Alert>Suspender una cuenta le impide crear o editar datos y oculta sus fichas públicas; no borra nada y se puede revertir. Las contraseñas las gestiona el sistema de autenticación: nadie, tampoco un administrador, puede verlas.</Alert>
      <form onSubmit={onSearch} className={styles.filters} style={{ marginTop: 16 }} role="search">
        <TextField label="Buscar por nombre o correo" value={term} onChange={(e) => setTerm(e.target.value)} />
        <Button type="submit" variant="secondary">Buscar</Button>
        {search && <Button variant="ghost" onClick={() => { setTerm(''); setSearch(''); setOffset(0); }}>Quitar filtro</Button>}
      </form>
      {msg && <div style={{ marginBottom: 12 }}><Alert kind={msg.kind}>{msg.text}</Alert></div>}
      {loading && !data && <PageLoader />}
      {error != null && <Alert kind="error">{humanizeError(error)}</Alert>}
      {data && (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className="sr-only">Usuarios registrados</caption>
              <thead><tr><th>Nombre</th><th>Correo</th><th>Estado</th><th>Animales</th><th>Alta</th><th>Último ingreso</th><th>Acción</th></tr></thead>
              <tbody>
                {rows.map((u) => {
                  const protectedRow = u.is_admin || u.id === user?.id;
                  return (
                    <tr key={u.id}>
                      <td data-label="Nombre"><strong>{u.full_name}</strong>{u.is_admin && <> <span className="badge badge-found">ADMIN</span></>}</td>
                      <td data-label="Correo">{u.email}</td>
                      <td data-label="Estado"><span className={`badge ${u.account_status === 'active' ? 'badge-active' : 'badge-lost'}`}>{u.account_status === 'active' ? 'ACTIVA' : 'SUSPENDIDA'}</span></td>
                      <td data-label="Animales">{u.animals_count}</td>
                      <td data-label="Alta">{fmtDate(u.created_at)}</td>
                      <td data-label="Último ingreso">{u.last_sign_in_at ? fmtDateTime(u.last_sign_in_at) : '—'}</td>
                      <td data-label="Acción">
                        {protectedRow ? <span className="muted">—</span> : acting === u.id ? (
                          <ReasonForm
                            title={u.account_status === 'active' ? `Suspender la cuenta de ${u.full_name}` : `Reactivar la cuenta de ${u.full_name}`}
                            confirmLabel={u.account_status === 'active' ? 'Suspender' : 'Reactivar'}
                            danger={u.account_status === 'active'}
                            onSubmit={(r) => apply(u, r)} onCancel={() => setActing(null)} />
                        ) : (
                          <Button variant={u.account_status === 'active' ? 'danger' : 'secondary'} small onClick={() => { setMsg(null); setActing(u.id); }}>
                            {u.account_status === 'active' ? 'Suspender' : 'Reactivar'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && <tr><td colSpan={7} className="muted">No hay usuarios que coincidan.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager total={rows[0]?.total_count ?? 0} offset={offset} onChange={setOffset} />
        </>
      )}
    </>
  );
}
