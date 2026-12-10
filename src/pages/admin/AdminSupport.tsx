import { useState } from 'react';
import { listTickets, updateTicket, type AdminTicket, type TicketStatus } from '../../lib/adminApi';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { fmtDateTime } from '../../lib/format';
import { Alert, Button, PageLoader, SelectField, TextArea } from '../../components/ui';
import { PAGE_SIZE, Pager } from './parts';
import styles from './Admin.module.css';

export const TICKET_LABEL: Record<TicketStatus, string> = { open: 'Abierta', in_progress: 'En curso', closed: 'Cerrada' };
const BADGE: Record<TicketStatus, string> = { open: 'badge-lost', in_progress: 'badge-found', closed: 'badge-deceased' };

function TicketCard({ t, onSaved }: { t: AdminTicket; onSaved: () => void }) {
  const [status, setStatus] = useState<TicketStatus>(t.status);
  const [note, setNote] = useState(t.admin_note ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const noteChanged = note.trim() !== (t.admin_note ?? '');
  const dirty = status !== t.status || noteChanged;

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      // null = no tocar la respuesta anterior
      await updateTicket(t.id, status, noteChanged ? note : null);
      setMsg({ kind: 'success', text: 'Guardado.' });
      onSaved();
    } catch (e) { setMsg({ kind: 'error', text: humanizeError(e) }); }
    finally { setBusy(false); }
  }

  return (
    <article className={`card ${styles.ticket}`} aria-label={`Solicitud: ${t.subject}`}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <strong style={{ fontSize: 18 }}>{t.subject}</strong>
        <span className={`badge ${BADGE[t.status]}`}>{TICKET_LABEL[t.status].toUpperCase()}</span>
      </div>
      <div className="muted" style={{ fontSize: 14 }}>{t.user_name} · {t.user_email} · {fmtDateTime(t.created_at)}</div>
      <p className={styles.ticketMsg}>{t.message}</p>
      <TextArea label="Respuesta para la persona" hint="La verá en su panel, en la sección Soporte." value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} rows={3} />
      <div className={styles.inline}>
        <SelectField label="Estado" value={status} onChange={(e) => setStatus(e.target.value as TicketStatus)}>
          <option value="open">Abierta</option><option value="in_progress">En curso</option><option value="closed">Cerrada</option>
        </SelectField>
        <Button onClick={save} loading={busy} disabled={!dirty}>Guardar</Button>
      </div>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
    </article>
  );
}

export default function AdminSupport() {
  const [status, setStatus] = useState<TicketStatus | ''>('');
  const [offset, setOffset] = useState(0);
  const { data, error, loading, reload } = useLoad(() => listTickets(status, PAGE_SIZE, offset), [status, offset]);
  const rows = data ?? [];
  return (
    <>
      <div className={styles.head}><h1>Soporte</h1></div>
      <div className={styles.filters}>
        <SelectField label="Estado" value={status} onChange={(e) => { setStatus(e.target.value as TicketStatus | ''); setOffset(0); }}>
          <option value="">Todas</option><option value="open">Abiertas</option><option value="in_progress">En curso</option><option value="closed">Cerradas</option>
        </SelectField>
      </div>
      {loading && !data && <PageLoader />}
      {error != null && <Alert kind="error">{humanizeError(error)}</Alert>}
      {data && (
        <>
          <div className="stack">
            {rows.map((t) => <TicketCard key={t.id + t.updated_at} t={t} onSaved={reload} />)}
            {rows.length === 0 && <Alert>No hay solicitudes para mostrar.</Alert>}
          </div>
          <Pager total={rows[0]?.total_count ?? 0} offset={offset} onChange={setOffset} />
        </>
      )}
    </>
  );
}
