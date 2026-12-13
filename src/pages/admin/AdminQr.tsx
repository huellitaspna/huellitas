import { useState } from 'react';
import { listQr, restoreQr, suspendQr, type AdminQr as QrRow, type QrStatus } from '../../lib/adminApi';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { fmtDate } from '../../lib/format';
import { STATUS_LABEL } from '../../lib/labels';
import { Alert, Button, PageLoader, SelectField } from '../../components/ui';
import { PAGE_SIZE, Pager, ReasonForm } from './parts';
import styles from './Admin.module.css';

const QR_LABEL: Record<QrStatus, string> = { active: 'ACTIVO', suspended: 'SUSPENDIDO', replaced: 'REEMPLAZADO' };
const QR_BADGE: Record<QrStatus, string> = { active: 'badge-active', suspended: 'badge-lost', replaced: 'badge-deceased' };

export default function AdminQr() {
  const [status, setStatus] = useState<QrStatus | ''>('');
  const [offset, setOffset] = useState(0);
  const { data, error, loading, reload } = useLoad(() => listQr(status, PAGE_SIZE, offset), [status, offset]);
  const [acting, setActing] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  async function apply(q: QrRow, reason: string) {
    try {
      if (q.status === 'active') await suspendQr(q.id, reason); else await restoreQr(q.id, reason);
      setMsg({ kind: 'success', text: q.status === 'active' ? 'Código suspendido: dejó de abrir la ficha.' : 'Código restaurado.' });
      setActing(null);
      reload();
    } catch (e) { setMsg({ kind: 'error', text: humanizeError(e) }); }
  }

  const rows = data ?? [];
  return (
    <>
      <div className={styles.head}><h1>Códigos QR</h1></div>
      <Alert>Los códigos se muestran enmascarados: desde acá no se puede abrir ninguna ficha. Un código suspendido deja de funcionar al instante; la persona puede generar uno nuevo desde su panel. Se ordenan por escaneos recientes, para detectar usos anormales.</Alert>
      <div className={styles.filters} style={{ marginTop: 16 }}>
        <SelectField label="Estado" value={status} onChange={(e) => { setStatus(e.target.value as QrStatus | ''); setOffset(0); }}>
          <option value="">Todos</option><option value="active">Activos</option><option value="suspended">Suspendidos</option><option value="replaced">Reemplazados</option>
        </SelectField>
      </div>
      {msg && <div style={{ marginBottom: 12 }}><Alert kind={msg.kind}>{msg.text}</Alert></div>}
      {loading && !data && <PageLoader />}
      {error != null && <Alert kind="error">{humanizeError(error)}</Alert>}
      {data && (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className="sr-only">Códigos QR</caption>
              <thead><tr><th>Código</th><th>Estado</th><th>Animal</th><th>Responsable</th><th>Escaneos 30 d</th><th>Ubicaciones 30 d</th><th>Creado</th><th>Acción</th></tr></thead>
              <tbody>
                {rows.map((q) => (
                  <tr key={q.id}>
                    <td data-label="Código" className={styles.mono}>{q.code_hint}</td>
                    <td data-label="Estado"><span className={`badge ${QR_BADGE[q.status]}`}>{QR_LABEL[q.status]}</span>{q.status_reason && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{q.status_reason}</div>}</td>
                    <td data-label="Animal">{q.species} · {STATUS_LABEL[q.animal_status]}</td>
                    <td data-label="Responsable">{q.owner_name}</td>
                    <td data-label="Escaneos 30 d">{q.scans_30d}</td>
                    <td data-label="Ubicaciones 30 d">{q.locations_30d}</td>
                    <td data-label="Creado">{fmtDate(q.created_at)}</td>
                    <td data-label="Acción">
                      {q.status === 'replaced' ? <span className="muted">—</span> : acting === q.id ? (
                        <ReasonForm max={200}
                          title={q.status === 'active' ? 'Suspender este código' : 'Restaurar este código'}
                          confirmLabel={q.status === 'active' ? 'Suspender' : 'Restaurar'} danger={q.status === 'active'}
                          onSubmit={(r) => apply(q, r)} onCancel={() => setActing(null)} />
                      ) : (
                        <Button variant={q.status === 'active' ? 'danger' : 'secondary'} small onClick={() => { setMsg(null); setActing(q.id); }}>
                          {q.status === 'active' ? 'Suspender' : 'Restaurar'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={8} className="muted">No hay códigos para mostrar.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager total={rows[0]?.total_count ?? 0} offset={offset} onChange={setOffset} />
        </>
      )}
    </>
  );
}
