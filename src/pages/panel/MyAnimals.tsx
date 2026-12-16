import { Link } from 'react-router-dom';
import { listAnimals } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { Alert, LinkButton, PageLoader, StatusBadge } from '../../components/ui';
import { PetPhoto, primaryPath } from '../../components/PetPhoto';
import { PawIcon, PlusIcon } from '../../components/Icons';
import styles from './Panel.module.css';

export default function MyAnimals() {
  const { data, error, loading } = useLoad(listAnimals, []);
  return (
    <>
      <div className={styles.pageHead}>
        <h1>Tus mascotas</h1>
        <LinkButton to="/panel/nueva"><PlusIcon size={20} /> Registrar mascota</LinkButton>
      </div>
      {loading && <PageLoader />}
      {error != null && <Alert kind="error">{humanizeError(error)}</Alert>}
      {data && data.length === 0 && (
        <div className={`card ${styles.empty}`}>
          <PawIcon size={48} />
          <h2 style={{ margin: 0 }}>Todavía no registraste ninguna mascota</h2>
          <p className="muted" style={{ margin: 0, maxWidth: 420 }}>Creá su ficha en un minuto: después vas a poder obtener su código QR.</p>
          <LinkButton to="/panel/nueva">Registrar mi primera mascota</LinkButton>
        </div>
      )}
      {data && data.length > 0 && (
        <ul className={styles.petGrid}>
          {data.map((a) => (
            <li key={a.id}>
              <Link to={`/panel/mascota/${a.id}`} className={`card ${styles.pet}`}>
                <PetPhoto path={primaryPath(a.photos)} alt={a.name} size={68} species={a.species?.name_es} />
                <div className={styles.petInfo}>
                  <div className={styles.petName}>{a.name}</div>
                  <div className="muted" style={{ fontSize: 14 }}>{a.species?.name_es}</div>
                </div>
                <StatusBadge status={a.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
