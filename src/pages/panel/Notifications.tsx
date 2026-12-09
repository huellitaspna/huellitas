import { Link } from 'react-router-dom';
import { listAnimals, listNotifications, markAllNotificationsRead } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { Alert, Button, PageLoader } from '../../components/ui';
import { NOTIFICATIONS_CHANGED } from './LocationsTab';
import styles from './Panel.module.css';

const fmt = (iso: string) => new Date(iso).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' });

export default function Notifications() {
  const notes = useLoad(listNotifications, []);
  const animals = useLoad(listAnimals, []);
  if (notes.loading && !notes.data) return <PageLoader />;
  if (notes.error) return <Alert kind="error">{humanizeError(notes.error)}</Alert>;
  const names = new Map((animals.data ?? []).map((a) => [a.id, a.name]));
  const list = notes.data ?? [];
  const unread = list.filter((n) => !n.read_at).length;

  return (
    <div style={{ maxWidth: 760 }}>
      <div className={styles.pageHead}>
        <h1>Avisos</h1>
        {unread > 0 && (
          <Button variant="secondary" small onClick={async () => { await markAllNotificationsRead(); window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED)); notes.reload(); }}>
            Marcar todo como leído
          </Button>
        )}
      </div>
      {list.length === 0 && <Alert>No tenés avisos. Cuando alguien comparta una ubicación de tus mascotas, aparecerá acá.</Alert>}
      <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {list.map((n) => {
          const id = n.payload.animal_id;
          const name = (id && names.get(id)) || 'tu mascota';
          return (
            <li key={n.id}>
              <Link to={id ? `/panel/mascota/${id}?tab=ubicaciones` : '/panel'} className="card" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', textDecoration: 'none', color: 'inherit', padding: 16, borderColor: n.read_at ? undefined : 'var(--olive-600)' }}>
                <span>
                  <strong>Alguien compartió una ubicación de {name}</strong>
                  <span className="muted" style={{ display: 'block', fontSize: 14 }}>{fmt(n.created_at)}</span>
                </span>
                {!n.read_at && <span className="badge badge-lost">NUEVO</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
