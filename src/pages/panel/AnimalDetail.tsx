import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { deleteAnimal, getAnimal, listSpecies } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { Alert, Button, PageLoader, StatusBadge } from '../../components/ui';
import { PetPhoto, primaryPath } from '../../components/PetPhoto';
import { DataTab, ContactTab, HealthTab, StatusTab } from './AnimalTabs';
import { QrTab } from './QrTab';
import { LocationsTab } from './LocationsTab';
import styles from './Panel.module.css';

const TABS = [
  { id: 'datos', label: 'Datos y fotos' },
  { id: 'salud', label: 'Salud y cuidados' },
  { id: 'contacto', label: 'Contacto visible' },
  { id: 'qr', label: 'Código QR' },
  { id: 'estado', label: 'Estado' },
  { id: 'ubicaciones', label: 'Ubicaciones recibidas' },
] as const;

export default function AnimalDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { warnings, created } = (useLocation().state as { warnings?: string[]; created?: boolean } | null) ?? {};
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'datos';
  const animal = useLoad(() => getAnimal(id), [id]);
  // En celular las pestañas se deslizan: la activa queda siempre a la vista.
  useEffect(() => { document.getElementById(`tab-${tab}`)?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [tab, animal.data?.id]);
  const species = useLoad(listSpecies, []);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [delError, setDelError] = useState<string | null>(null);

  if (animal.loading && !animal.data) return <PageLoader />;
  if (animal.error) return <Alert kind="error">{humanizeError(animal.error)}</Alert>;
  const a = animal.data;
  if (!a) return (
    <div className="stack"><Alert kind="error">No encontramos esa mascota.</Alert><Link to="/panel">← Volver a mis mascotas</Link></div>
  );

  async function remove() {
    setDeleting(true);
    setDelError(null);
    try { await deleteAnimal(a!.id); navigate('/panel', { replace: true }); }
    catch (e) { setDelError(humanizeError(e)); setDeleting(false); }
  }

  return (
    <div>
      <p style={{ margin: 0 }}><Link to="/panel">← Mis mascotas</Link></p>
      {warnings?.map((w) => <div key={w} style={{ marginTop: 12 }}><Alert>{w} Podés reintentarlo desde esta pantalla.</Alert></div>)}
      <div className={styles.detailHead} style={{ marginTop: 14 }}>
        <PetPhoto path={primaryPath(a.photos)} alt={a.name} size={84} radius={22} species={a.species.name_es} />
        <div>
          <h1>{a.name}</h1>
          <div className="row" style={{ gap: 10 }}><span className="muted">{a.species.name_es}</span><StatusBadge status={a.status} /></div>
        </div>
      </div>

      <div role="tablist" aria-label="Secciones de la ficha" className={styles.tabs}>
        {TABS.map((t) => (
          <button key={t.id} role="tab" type="button" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`panel-${t.id}`}
            className={styles.tab} onClick={() => setParams({ tab: t.id }, { replace: true })}>{t.label}</button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className={styles.panelBox}>
        {tab === 'datos' && <DataTab animal={a} species={species.data ?? []} onSaved={animal.reload} />}
        {tab === 'salud' && <HealthTab animal={a} onSaved={animal.reload} />}
        {tab === 'contacto' && <ContactTab animalId={a.id} />}
        {tab === 'qr' && <QrTab animal={a} justCreated={created} />}
        {tab === 'estado' && <StatusTab animal={a} onSaved={animal.reload} />}
        {tab === 'ubicaciones' && <LocationsTab animalId={a.id} name={a.name} />}

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '40px 0 24px' }} />
        {!confirming ? (
          <Button variant="danger" onClick={() => setConfirming(true)}>Eliminar mascota</Button>
        ) : (
          <div className={styles.confirm} role="alertdialog" aria-labelledby="del-title">
            <strong id="del-title">¿Eliminar a {a.name} definitivamente?</strong>
            <span>Se borrarán su ficha, sus fotos y su código QR. El QR impreso dejará de funcionar y esto no se puede deshacer.</span>
            {delError && <Alert kind="error">{delError}</Alert>}
            <div className="row">
              <Button variant="danger-solid" onClick={remove} loading={deleting}>Sí, eliminar</Button>
              <Button variant="secondary" onClick={() => setConfirming(false)} disabled={deleting}>Cancelar</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
