import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createAnimal, createPhone, listPhones, listSpecies, setPublicPhones, uploadAnimalPhoto, type PhoneInput } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { useAuth } from '../../lib/auth';
import { humanizeError } from '../../lib/errors';
import { toAnimalInput, type AnimalFormValues } from '../../lib/validation';
import { Alert, Button, CheckField, PageLoader } from '../../components/ui';
import { AnimalForm } from '../../components/AnimalForm';
import { PhoneForm } from '../../components/PhoneForm';
import styles from './Panel.module.css';

export default function NewAnimal() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const species = useLoad(listSpecies, []);
  const phones = useLoad(listPhones, []);
  const [step, setStep] = useState<1 | 2>(1);
  const [basics, setBasics] = useState<AnimalFormValues | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (species.loading || phones.loading) return <PageLoader />;
  if (species.error || phones.error) return <Alert kind="error">{humanizeError(species.error ?? phones.error)}</Alert>;
  const list = phones.data ?? [];
  const chosen = selected ?? new Set(list.map((p) => p.id));

  async function addPhone(input: PhoneInput) {
    try {
      const p = await createPhone(input);
      setSelected(new Set([...chosen, p.id]));
      setError(null);
      phones.reload();
    } catch (e) { setError(humanizeError(e)); }
  }

  async function finish() {
    if (!basics || !user) return;
    setBusy(true);
    setError(null);
    let id: string;
    try { id = await createAnimal(toAnimalInput(basics)); } catch (e) { setBusy(false); return setError(humanizeError(e)); }
    const warnings: string[] = [];
    try { await setPublicPhones(id, [...chosen]); } catch { warnings.push('No pudimos guardar los teléfonos visibles.'); }
    if (photo) {
      try { await uploadAnimalPhoto(user.id, id, photo, true); }
      catch (e) { warnings.push(e instanceof Error && !('code' in e) ? e.message : 'No pudimos subir la foto.'); }
    }
    setBusy(false);
    navigate(`/panel/mascota/${id}?tab=qr`, { replace: true, state: warnings.length ? { warnings } : undefined });
  }

  return (
    <div className={styles.panelBox}>
      <p style={{ margin: 0 }}><Link to="/panel">← Mis mascotas</Link></p>
      <h1 style={{ marginTop: 8 }}>Registrar mascota</h1>
      <p className="muted" role="status">Paso {step} de 2 · {step === 1 ? 'Datos básicos' : 'Teléfonos visibles'}</p>

      {step === 1 && (
        <div className="stack">
          <AnimalForm compact species={species.data ?? []} initial={basics ?? undefined} submitLabel="Continuar" onSubmit={(v) => { setBasics(v); setStep(2); }} />
          <div className="field">
            <span className="field-label">Foto principal (opcional)</span>
            <input ref={fileRef} type="file" accept="image/*" hidden aria-label="Elegir foto" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            <div className="row">
              <Button variant="secondary" small onClick={() => fileRef.current?.click()}>{photo ? 'Cambiar foto' : 'Elegir foto'}</Button>
              {photo && <span className="muted" style={{ fontSize: 14 }}>{photo.name}</span>}
            </div>
            <span className="field-hint">Podés agregar más fotos después.</span>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="stack">
          {error && <Alert kind="error">{error}</Alert>}
          <p style={{ margin: 0 }}>Elegí qué números verá quien escanee el QR de <strong>{basics?.name}</strong>.</p>
          {list.length > 0 && (
            <div className="stack" style={{ gap: 10 }}>
              {list.map((p) => (
                <div key={p.id} className="card" style={{ padding: 14 }}>
                  <CheckField checked={chosen.has(p.id)}
                    onChange={(e) => { const n = new Set(chosen); if (e.target.checked) n.add(p.id); else n.delete(p.id); setSelected(n); }}
                    label={<strong>{p.phone_e164}</strong>}
                    hint={[p.kind === 'primary' ? 'Principal' : 'Alternativo', p.is_whatsapp ? 'WhatsApp' : null, p.label].filter(Boolean).join(' · ')} />
                </div>
              ))}
            </div>
          )}
          <details open={list.length === 0} className="card">
            <summary style={{ fontWeight: 700, cursor: 'pointer' }}>{list.length ? 'Agregar otro teléfono' : 'Agregá tu teléfono'}</summary>
            <div style={{ marginTop: 16 }}><PhoneForm defaultKind={list.length ? 'alternate' : 'primary'} onSubmit={addPhone} submitLabel="Agregar" /></div>
          </details>
          {chosen.size === 0 && <Alert>Sin un teléfono visible, quien lo encuentre no podrá contactarte. Podés agregarlo más tarde.</Alert>}
          <div className="row">
            <Button variant="secondary" onClick={() => setStep(1)} disabled={busy}>Atrás</Button>
            <Button onClick={finish} loading={busy}>Registrar mascota</Button>
          </div>
        </div>
      )}
    </div>
  );
}
