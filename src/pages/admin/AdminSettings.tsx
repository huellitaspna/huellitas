import { useState } from 'react';
import { listSettings, SETTING_META, updateSetting, type SettingRow } from '../../lib/adminApi';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { fmtDateTime } from '../../lib/format';
import { Alert, Button, PageLoader } from '../../components/ui';
import styles from './Admin.module.css';

function SettingItem({ row, onSaved }: { row: SettingRow; onSaved: () => void }) {
  const meta = SETTING_META[row.key];
  const [value, setValue] = useState(String(row.value));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const n = Number(value);
  const valid = /^[0-9]+$/.test(value.trim()) && n >= meta.min && n <= meta.max;

  async function save() {
    setBusy(true);
    setMsg(null);
    try { await updateSetting(row.key, n); setMsg({ kind: 'success', text: 'Guardado.' }); onSaved(); }
    catch (e) { setMsg({ kind: 'error', text: humanizeError(e) }); }
    finally { setBusy(false); }
  }

  return (
    <div className={styles.settingRow}>
      <div>
        <label htmlFor={`s-${row.key}`} style={{ fontWeight: 700 }}>{meta.label}</label>
        <div className="field-hint">Entre {meta.min} y {meta.max} {meta.unit}. Última modificación: {fmtDateTime(row.updated_at)}.</div>
        {meta.warn && <div className="field-hint">{meta.warn}</div>}
        {msg && <div style={{ marginTop: 8 }}><Alert kind={msg.kind}>{msg.text}</Alert></div>}
      </div>
      <div className={styles.inline}>
        <input id={`s-${row.key}`} className={`input ${styles.num}`} inputMode="numeric" value={value} aria-invalid={!valid} onChange={(e) => setValue(e.target.value)} />
        <Button onClick={save} loading={busy} disabled={!valid || n === row.value}>Guardar</Button>
      </div>
    </div>
  );
}

export default function AdminSettings() {
  const { data, error, loading, reload } = useLoad(listSettings, []);
  if (loading && !data) return <PageLoader />;
  if (error) return <Alert kind="error">{humanizeError(error)}</Alert>;
  return (
    <>
      <div className={styles.head}><h1>Parámetros generales</h1></div>
      <Alert>Los límites protegen la plataforma de abusos y se aplican al instante. Cada cambio queda registrado en la auditoría con el valor anterior y el nuevo.</Alert>
      <div className="card" style={{ marginTop: 16 }}>
        {(data ?? []).map((r) => <SettingItem key={r.key + r.updated_at} row={r} onSaved={reload} />)}
      </div>
    </>
  );
}
