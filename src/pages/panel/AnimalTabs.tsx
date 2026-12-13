import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getStatusHistory, listPhones, listPublicPhoneIds, setPublicPhones, updateAnimal, updateHealth, type HealthInput } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { useAuth } from '../../lib/auth';
import { humanizeError } from '../../lib/errors';
import { HEALTH_LABEL, SPECIES_DETAIL_FIELDS, STATUS_HELP, STATUS_LABEL } from '../../lib/labels';
import { toAnimalInput, ageLabel, type AnimalFormValues } from '../../lib/validation';
import { HEALTH_TEXT_FIELDS, type Animal, type AnimalStatus, type Species } from '../../types';
import { Alert, Button, CheckField, PageLoader, TextArea, TextField } from '../../components/ui';
import { AnimalForm, animalToFormValues } from '../../components/AnimalForm';
import { PhotoManager } from '../../components/PhotoManager';
import styles from './Panel.module.css';

const fmtDate = (iso: string) => new Date(iso).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' });

function useSave() {
  const [state, setState] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<void>, okText = 'Cambios guardados.') {
    setBusy(true);
    setState(null);
    try { await fn(); setState({ kind: 'success', text: okText }); }
    catch (e) { setState({ kind: 'error', text: humanizeError(e) }); }
    finally { setBusy(false); }
  }
  return { state, busy, run };
}

// ---------- Datos y fotos ----------
export function DataTab({ animal, species, onSaved }: { animal: Animal; species: Species[]; onSaved: () => void }) {
  const { user } = useAuth();
  const { state, run } = useSave();
  const age = ageLabel(animal.birth_date, animal.approx_age_months);
  return (
    <div className="stack" style={{ gap: 28 }}>
      {state && <Alert kind={state.kind}>{state.text}</Alert>}
      {age && <p className="muted" style={{ margin: 0 }}>Edad: {age}</p>}
      <AnimalForm key={animal.id + animal.created_at} species={species} initial={animalToFormValues(animal)} submitLabel="Guardar datos"
        onSubmit={(v: AnimalFormValues) => run(async () => { await updateAnimal(animal.id, toAnimalInput(v)); onSaved(); })} />
      {user && <PhotoManager ownerId={user.id} animalId={animal.id} name={animal.name} photos={animal.photos} onChange={onSaved} />}
    </div>
  );
}

// ---------- Salud y cuidados ----------
export function HealthTab({ animal, onSaved }: { animal: Animal; onSaved: () => void }) {
  const h = animal.health;
  const group = animal.species.species_group;
  const detailFields = SPECIES_DETAIL_FIELDS[group];
  const { state, busy, run } = useSave();
  const [texts, setTexts] = useState<Record<string, string>>(() => Object.fromEntries(HEALTH_TEXT_FIELDS.map((k) => [k, h?.[k] ?? ''])));
  const [details, setDetails] = useState<Record<string, string | boolean>>(() => {
    const out: Record<string, string | boolean> = {};
    for (const f of detailFields) { const v = h?.species_details?.[f.key]; out[f.key] = f.type === 'boolean' ? v === true : typeof v === 'string' ? v : ''; }
    return out;
  });
  const [current, setCurrent] = useState(h?.is_current ?? true);

  function save() {
    const species_details: HealthInput['species_details'] = {};
    for (const f of detailFields) {
      const v = details[f.key];
      if (f.type === 'boolean') { if (v === true) species_details[f.key] = true; }
      else if (typeof v === 'string' && v.trim()) species_details[f.key] = v.trim().slice(0, 200);
    }
    const payload = { is_current: current, species_details } as HealthInput;
    for (const k of HEALTH_TEXT_FIELDS) payload[k] = texts[k].trim() || null;
    return run(async () => { await updateHealth(animal.id, payload); onSaved(); });
  }

  return (
    <div className="stack">
      <Alert>Esta información será visible para cualquier persona que escanee el QR, para facilitar una atención adecuada. Todos los campos son opcionales.</Alert>
      {state && <Alert kind={state.kind}>{state.text}</Alert>}
      {h && <p className="muted" style={{ margin: 0 }}>Última actualización: {fmtDate(h.health_updated_at)}</p>}
      <CheckField checked={current} onChange={(e) => setCurrent(e.target.checked)} label="La información sanitaria está vigente" hint="Desmarcala si ya no está actualizada." />
      {HEALTH_TEXT_FIELDS.map((k) => (
        <TextArea key={k} label={HEALTH_LABEL[k].label} hint={HEALTH_LABEL[k].hint} value={texts[k]} maxLength={1000}
          onChange={(e) => setTexts((s) => ({ ...s, [k]: e.target.value }))} />
      ))}
      {detailFields.length > 0 && (
        <fieldset style={{ border: '1px solid var(--border)', borderRadius: 14, padding: 16 }} className="stack">
          <legend style={{ fontWeight: 800, padding: '0 8px' }}>Específico de {animal.species.name_es.toLowerCase()}</legend>
          {detailFields.map((f) => f.type === 'boolean'
            ? <CheckField key={f.key} label={f.label} checked={details[f.key] === true} onChange={(e) => setDetails((s) => ({ ...s, [f.key]: e.target.checked }))} />
            : <TextField key={f.key} label={f.label} maxLength={200} value={String(details[f.key] ?? '')} onChange={(e) => setDetails((s) => ({ ...s, [f.key]: e.target.value }))} />)}
        </fieldset>
      )}
      <div><Button onClick={save} loading={busy}>Guardar salud y cuidados</Button></div>
    </div>
  );
}

// ---------- Contacto visible ----------
export function ContactTab({ animalId }: { animalId: string }) {
  const phones = useLoad(listPhones, []);
  const current = useLoad(() => listPublicPhoneIds(animalId), [animalId]);
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const { state, busy, run } = useSave();

  if (phones.loading || current.loading) return <PageLoader />;
  if (phones.error || current.error) return <Alert kind="error">{humanizeError(phones.error ?? current.error)}</Alert>;
  const list = phones.data ?? [];
  const chosen = selected ?? new Set(current.data ?? []);

  if (list.length === 0)
    return (
      <div className="stack">
        <Alert>Todavía no cargaste ningún teléfono. Sin uno visible, quien encuentre a tu mascota no podrá contactarte.</Alert>
        <div><Link className="btn btn-primary" to="/panel/telefonos">Agregar un teléfono</Link></div>
      </div>
    );

  return (
    <div className="stack">
      <p style={{ margin: 0 }}>Elegí qué números aparecen en la ficha de este animal. La ficha mostrará botones para llamar y abrir WhatsApp.</p>
      {state && <Alert kind={state.kind}>{state.text}</Alert>}
      {list.map((p) => (
        <div key={p.id} className="card" style={{ padding: 14 }}>
          <CheckField checked={chosen.has(p.id)}
            onChange={(e) => { const n = new Set(chosen); if (e.target.checked) n.add(p.id); else n.delete(p.id); setSelected(n); }}
            label={<strong>{p.phone_e164}</strong>}
            hint={[p.kind === 'primary' ? 'Principal' : 'Alternativo', p.is_whatsapp ? 'WhatsApp' : null, p.label].filter(Boolean).join(' · ')} />
        </div>
      ))}
      {chosen.size === 0 && <Alert>Sin un teléfono visible, quien lo encuentre no podrá contactarte.</Alert>}
      <div className="row">
        <Button loading={busy} onClick={() => run(async () => { await setPublicPhones(animalId, [...chosen]); current.reload(); setSelected(null); })}>Guardar</Button>
        <Link className="btn btn-secondary" to="/panel/telefonos">Administrar mis teléfonos</Link>
      </div>
    </div>
  );
}

// ---------- Estado ----------
export function StatusTab({ animal, onSaved }: { animal: Animal; onSaved: () => void }) {
  const [next, setNext] = useState<AnimalStatus>(animal.status);
  const [ack, setAck] = useState(false);
  const history = useLoad(() => getStatusHistory(animal.id), [animal.id, animal.status]);
  const { state, busy, run } = useSave();
  const changed = next !== animal.status;
  const needsAck = changed && next === 'deceased';

  return (
    <div className="stack">
      <p style={{ margin: 0 }}>El estado se actualiza al instante en la ficha QR. Solo vos podés cambiarlo.</p>
      {state && <Alert kind={state.kind}>{state.text}</Alert>}
      <div role="radiogroup" aria-label="Estado del animal" className="stack" style={{ gap: 10 }}>
        {(Object.keys(STATUS_LABEL) as AnimalStatus[]).map((s) => (
          <label key={s} className={`${styles.statusOpt}${next === s ? ' ' + styles.sel : ''}`}>
            <input type="radio" name="status" value={s} checked={next === s} onChange={() => { setNext(s); setAck(false); }} />
            <span><strong>{STATUS_LABEL[s]}</strong><span className="field-hint" style={{ display: 'block' }}>{STATUS_HELP[s]}</span></span>
          </label>
        ))}
      </div>
      {needsAck && <CheckField checked={ack} onChange={(e) => setAck(e.target.checked)} label="Confirmo que quiero marcar a este animal como fallecido." />}
      <div><Button loading={busy} disabled={!changed || (needsAck && !ack)}
        onClick={() => run(async () => { await updateAnimal(animal.id, { status: next }); onSaved(); }, 'Estado actualizado.')}>Guardar estado</Button></div>
      {history.data && history.data.length > 0 && (
        <section aria-labelledby="hist"><h3 id="hist" style={{ marginBottom: 8 }}>Historial</h3>
          <ul className={styles.history}>
            {history.data.map((h) => (
              <li key={h.id} className="muted">{fmtDate(h.changed_at)} · {h.old_status ? `${STATUS_LABEL[h.old_status]} → ` : 'Alta: '}{STATUS_LABEL[h.new_status]}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
