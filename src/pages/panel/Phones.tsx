import { useState } from 'react';
import { createPhone, deletePhone, listPhones, updatePhone, type PhoneInput } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { Alert, Button, PageLoader } from '../../components/ui';
import { PhoneForm } from '../../components/PhoneForm';
import { PlusIcon } from '../../components/Icons';
import styles from './Panel.module.css';

export default function Phones() {
  const { data, error, loading, reload } = useLoad(listPhones, []);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  async function act(fn: () => Promise<void>, ok: string) {
    try { await fn(); setMsg({ kind: 'success', text: ok }); setEditing(null); setConfirmDel(null); reload(); }
    catch (e) { setMsg({ kind: 'error', text: humanizeError(e) }); }
  }

  if (loading && !data) return <PageLoader />;
  if (error) return <Alert kind="error">{humanizeError(error)}</Alert>;
  const list = data ?? [];

  return (
    <div style={{ maxWidth: 760 }}>
      <div className={styles.pageHead}>
        <h1>Mis teléfonos</h1>
        {editing !== 'new' && <Button onClick={() => { setMsg(null); setEditing('new'); }}><PlusIcon size={20} /> Agregar</Button>}
      </div>
      <p className="muted">Acá cargás tus números una sola vez. Después elegís cuáles muestra cada mascota.</p>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      {editing === 'new' && (
        <div className="card" style={{ margin: '16px 0' }}>
          <PhoneForm defaultKind={list.some((p) => p.kind === 'primary') ? 'alternate' : 'primary'} onCancel={() => setEditing(null)}
            onSubmit={(i: PhoneInput) => act(async () => { await createPhone(i); }, 'Teléfono agregado.')} submitLabel="Agregar teléfono" />
        </div>
      )}
      <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
        {list.map((p) => (
          <li key={p.id} className="card">
            {editing === p.id ? (
              <PhoneForm initial={p} onCancel={() => setEditing(null)} onSubmit={(i) => act(async () => { await updatePhone(p.id, i); }, 'Teléfono actualizado.')} />
            ) : (
              <div className={styles.phoneItem} style={{ padding: 0 }}>
                <div>
                  <strong style={{ fontSize: 18 }}>{p.phone_e164}</strong>
                  <div className="muted" style={{ fontSize: 14 }}>{[p.kind === 'primary' ? 'Principal' : 'Alternativo', p.is_whatsapp ? 'WhatsApp' : null, p.label].filter(Boolean).join(' · ')}</div>
                </div>
                {confirmDel === p.id ? (
                  <div className="row">
                    <span>¿Quitarlo de todas tus mascotas?</span>
                    <Button variant="danger-solid" small onClick={() => act(() => deletePhone(p.id), 'Teléfono eliminado.')}>Sí, eliminar</Button>
                    <Button variant="secondary" small onClick={() => setConfirmDel(null)}>No</Button>
                  </div>
                ) : (
                  <div className="row">
                    <Button variant="secondary" small onClick={() => { setMsg(null); setEditing(p.id); }}>Editar</Button>
                    <Button variant="danger" small onClick={() => setConfirmDel(p.id)}>Eliminar</Button>
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {list.length === 0 && editing !== 'new' && <Alert>Todavía no cargaste ningún teléfono.</Alert>}
    </div>
  );
}
