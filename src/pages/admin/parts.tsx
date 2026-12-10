import { useState, type FormEvent } from 'react';
import { Button, TextArea } from '../../components/ui';
import { fmtNum } from '../../lib/format';
import styles from './Admin.module.css';

export const PAGE_SIZE = 20;

export function Pager({ total, offset, limit = PAGE_SIZE, onChange }: { total: number; offset: number; limit?: number; onChange: (offset: number) => void }) {
  if (total <= limit) return total ? <p className={styles.pager}>Mostrando {fmtNum(total)} {total === 1 ? 'resultado' : 'resultados'}</p> : null;
  const from = offset + 1;
  const to = Math.min(offset + limit, total);
  return (
    <nav className={styles.pager} aria-label="Paginación">
      <span>Mostrando {fmtNum(from)}–{fmtNum(to)} de {fmtNum(total)}</span>
      <span className="row">
        <Button variant="secondary" small disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - limit))}>← Anterior</Button>
        <Button variant="secondary" small disabled={to >= total} onClick={() => onChange(offset + limit)}>Siguiente →</Button>
      </span>
    </nav>
  );
}

/** Pide un motivo antes de una acción sensible (queda en la auditoría). */
export function ReasonForm({ title, confirmLabel, danger, max = 300, onSubmit, onCancel }: {
  title: string; confirmLabel: string; danger?: boolean; max?: number;
  onSubmit: (reason: string) => Promise<void>; onCancel: () => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const r = reason.trim();
    if (r.length < 3) return setError('Escribí un motivo de al menos 3 caracteres.');
    setError(undefined);
    setBusy(true);
    try { await onSubmit(r); } finally { setBusy(false); }
  }

  return (
    <form className={styles.reason} onSubmit={submit} noValidate>
      <strong>{title}</strong>
      <TextArea label="Motivo (queda registrado en la auditoría)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={max} error={error} rows={3} />
      <div className="row">
        <Button type="submit" variant={danger ? 'danger-solid' : 'primary'} small loading={busy}>{confirmLabel}</Button>
        <Button variant="secondary" small onClick={onCancel} disabled={busy}>Cancelar</Button>
      </div>
    </form>
  );
}

/** Gráfico de barras accesible (SVG simple, sin librerías). */
export function BarChart({ title, days, values }: { title: string; days: string[]; values: number[] }) {
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const W = 300, H = 80, gap = 2;
  const bw = (W - gap * (values.length - 1)) / Math.max(values.length, 1);
  return (
    <figure style={{ margin: 0 }}>
      <figcaption style={{ fontWeight: 700, marginBottom: 6 }}>{title} <span className="muted" style={{ fontWeight: 500 }}>· total {fmtNum(total)} en {values.length} días</span></figcaption>
      <svg className={styles.bars} viewBox={`0 0 ${W} ${H + 4}`} role="img" aria-label={`${title}: ${fmtNum(total)} en los últimos ${values.length} días. Máximo diario: ${max === 1 && total === 0 ? 0 : max}.`}>
        {values.map((v, i) => {
          const h = v === 0 ? 1 : Math.max(3, (v / max) * H);
          return (
            <rect key={days[i] ?? i} className={styles.bar} x={i * (bw + gap)} y={H - h + 2} width={bw} height={h} rx={1.5}>
              <title>{`${days[i] ?? ''}: ${v}`}</title>
            </rect>
          );
        })}
      </svg>
    </figure>
  );
}
