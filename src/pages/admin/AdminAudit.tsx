import { useState } from 'react';
import { AUDIT_LABEL, listAudit, type AuditRow } from '../../lib/adminApi';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { fmtDateTime } from '../../lib/format';
import { Alert, PageLoader, SelectField } from '../../components/ui';
import { PAGE_SIZE, Pager } from './parts';
import styles from './Admin.module.css';

/** Resume el detalle en una línea legible. React escapa todo el texto. */
export function describeDetail(r: AuditRow): string {
  const d = r.detail ?? {};
  const parts: string[] = [];
  if (typeof d.reason === 'string') parts.push(`Motivo: ${d.reason}`);
  if (r.action === 'setting.update') parts.push(`${r.target_id}: ${String(d.from)} → ${String(d.to)}`);
  else if ('from' in d && 'to' in d) parts.push(`${String(d.from)} → ${String(d.to)}`);
  if (d.note_changed === true) parts.push('Se modificó la respuesta');
  return parts.join(' · ') || '—';
}

export default function AdminAudit() {
  const [action, setAction] = useState('');
  const [offset, setOffset] = useState(0);
  const { data, error, loading } = useLoad(() => listAudit(action, PAGE_SIZE, offset), [action, offset]);
  const rows = data ?? [];
  return (
    <>
      <div className={styles.head}><h1>Auditoría</h1></div>
      <Alert>Registro de las acciones de administración. Solo se agrega: nadie puede modificarlo ni borrarlo.</Alert>
      <div className={styles.filters} style={{ marginTop: 16 }}>
        <SelectField label="Tipo de acción" value={action} onChange={(e) => { setAction(e.target.value); setOffset(0); }}>
          <option value="">Todas</option>
          {Object.entries(AUDIT_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </SelectField>
      </div>
      {loading && !data && <PageLoader />}
      {error != null && <Alert kind="error">{humanizeError(error)}</Alert>}
      {data && (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className="sr-only">Registro de auditoría</caption>
              <thead><tr><th>Fecha</th><th>Administrador</th><th>Acción</th><th>Objetivo</th><th>Detalle</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Fecha" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(r.created_at)}</td>
                    <td data-label="Administrador">{r.admin_email ?? <span className="muted">cuenta eliminada</span>}</td>
                    <td data-label="Acción">{AUDIT_LABEL[r.action] ?? r.action}</td>
                    <td data-label="Objetivo" className={styles.mono}>{r.target_type ? `${r.target_type}:${(r.target_id ?? '').slice(0, 8)}` : '—'}</td>
                    <td data-label="Detalle" style={{ overflowWrap: 'anywhere' }}>{describeDetail(r)}</td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={5} className="muted">Todavía no hay acciones registradas.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager total={rows[0]?.total_count ?? 0} offset={offset} onChange={setOffset} />
        </>
      )}
    </>
  );
}
