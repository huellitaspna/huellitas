import { useRef, useState } from 'react';
import { deleteAnimalPhoto, getSettingInt, setPrimaryPhoto, uploadAnimalPhoto } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { humanizeError } from '../lib/errors';
import { Alert, Button } from './ui';
import { PetPhoto } from './PetPhoto';
import type { AnimalPhoto } from '../types';
import styles from './PhotoManager.module.css';


export function PhotoManager({ ownerId, animalId, name, photos, onChange }: {
  ownerId: string; animalId: string; name: string; photos: AnimalPhoto[]; onChange: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  // El tope lo define un parámetro que puede cambiar el administrador (el servidor lo hace cumplir igual).
  const MAX_PHOTOS = useLoad(() => getSettingInt('max_photos_per_animal', 6), []).data ?? 6;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try { await fn(); onChange(); } catch (e) {
      setError(e instanceof Error && !('code' in e) ? e.message : humanizeError(e));
    } finally { setBusy(false); }
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, MAX_PHOTOS - photos.length);
    await run(async () => {
      let first = photos.length === 0;
      for (const f of list) { await uploadAnimalPhoto(ownerId, animalId, f, first); first = false; }
    });
    if (input.current) input.current.value = '';
  }

  return (
    <section aria-labelledby="photos-title" className="stack">
      <h3 id="photos-title" style={{ margin: 0 }}>Fotografías</h3>
      <p className="muted" style={{ margin: 0 }}>La principal es la que se ve primero en la ficha. Hasta {MAX_PHOTOS} fotos.</p>
      {error && <Alert kind="error">{error}</Alert>}
      <ul className={styles.grid}>
        {photos.map((p) => (
          <li key={p.id} className={styles.item}>
            <PetPhoto path={p.storage_path} size={120} radius={16} alt={`Foto de ${name}`} />
            {p.is_primary
              ? <span className="badge badge-active">PRINCIPAL</span>
              : <Button variant="secondary" small disabled={busy} onClick={() => run(() => setPrimaryPhoto(animalId, p.id))}>Hacer principal</Button>}
            <Button variant="danger" small disabled={busy} onClick={() => run(() => deleteAnimalPhoto(p, photos.filter((x) => x.id !== p.id)))}>Quitar</Button>
          </li>
        ))}
      </ul>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} aria-label="Elegir fotos" />
      <div>
        <Button variant="secondary" loading={busy} disabled={photos.length >= MAX_PHOTOS} onClick={() => input.current?.click()}>
          {photos.length ? 'Agregar fotos' : 'Subir foto principal'}
        </Button>
      </div>
    </section>
  );
}
