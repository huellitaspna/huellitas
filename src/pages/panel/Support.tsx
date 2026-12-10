import { useState, type FormEvent } from 'react';
import { createTicket, listMyTickets } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { fmtDateTime } from '../../lib/format';
import { Alert, Button, PageLoader, TextArea, TextField } from '../../components/ui';
import styles from './Panel.module.css';

const LABEL = { open: 'Abierta', in_progress: 'En curso', closed: 'Cerrada' } as const;
const BADGE = { open: 'badge-lost', in_progress: 'badge-found', closed: 'badge-deceased' } as const;

export default function Support() {
  const { data, error, loading, reload } = useLoad(listMyTickets, []);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [errs, setErrs] = useState<{ subject?: string; message?: string }>({});
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const s = subject.trim(), m = message.trim();
    const next: typeof errs = {};
    if (s.length < 3) next.subject = 'Escribí un asunto de al menos 3 caracteres.';
    if (m.length < 10) next.message = 'Contanos un poco más (al menos 10 caracteres).';
    setErrs(next);
    if (next.subject || next.message) return;
    setBusy(true);
    setMsg(null);
    try {
      await createTicket(s, m);
      setSubject(''); setMessage('');
      setMsg({ kind: 'success', text: 'Recibimos tu consulta. Vas a ver la respuesta acá.' });
      reload();
    } catch (err) { setMsg({ kind: 'error', text: humanizeError(err) }); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ maxWidth: 760 }} className="stack">
      <div className={styles.pageHead}><h1>Soporte</h1></div>
      <form onSubmit={submit} className="card stack" noValidate>
        <h2 style={{ margin: 0, fontSize: 20 }}>Escribinos</h2>
        <p className="muted" style={{ margin: 0 }}>No incluyas contraseñas. Si necesitás reemplazar el código QR de una mascota, podés hacerlo vos mismo desde su ficha, en la pestaña «Código QR».</p>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <TextField label="Asunto" value={subject} onChange={(e) => setSubject(e.target.value)} error={errs.subject} maxLength={120} />
        <TextArea label="Tu consulta" value={message} onChange={(e) => setMessage(e.target.value)} error={errs.message} maxLength={2000} rows={5} />
        <div><Button type="submit" loading={busy}>Enviar</Button></div>
      </form>

      <section aria-labelledby="mine">
        <h2 id="mine" style={{ fontSize: 20 }}>Tus consultas</h2>
        {loading && !data && <PageLoader />}
        {error != null && <Alert kind="error">{humanizeError(error)}</Alert>}
        {data && data.length === 0 && <p className="muted">Todavía no enviaste ninguna consulta.</p>}
        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {(data ?? []).map((t) => (
            <li key={t.id} className="card stack" style={{ gap: 8 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{t.subject}</strong><span className={`badge ${BADGE[t.status]}`}>{LABEL[t.status].toUpperCase()}</span>
              </div>
              <div className="muted" style={{ fontSize: 13 }}>{fmtDateTime(t.created_at)}</div>
              <p style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{t.message}</p>
              {t.admin_note && <div className="alert alert-success" style={{ whiteSpace: 'pre-wrap' }}><strong>Respuesta del equipo:</strong> {t.admin_note}</div>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
