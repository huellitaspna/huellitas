import { useEffect, useRef, useState } from 'react';
import { deleteLocation, listLocations, markAnimalLocationsRead } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { Alert, Button, PageLoader } from '../../components/ui';
import { PinIcon } from '../../components/Icons';

export const NOTIFICATIONS_CHANGED = 'huellitas:notifications-changed';
const fmt = (iso: string) => new Date(iso).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' });
const mapUrl = (lat: number, lng: number) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

export function LocationsTab({ animalId, name }: { animalId: string; name: string }) {
  const { data, error, loading, reload } = useLoad(() => listLocations(animalId), [animalId]);
  const [msg, setMsg] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  // Se recuerda cuáles eran nuevas al abrir la pestaña, antes de marcarlas como leídas.
  const newIds = useRef<Set<string>>(new Set());
  const marked = useRef(false);

  useEffect(() => {
    if (!data || marked.current) return;
    marked.current = true;
    newIds.current = new Set(data.filter((l) => !l.read_at).map((l) => l.id));
    if (newIds.current.size)
      markAnimalLocationsRead(animalId).then(() => window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED))).catch(() => {});
  }, [data, animalId]);

  async function remove(id: string) {
    try { await deleteLocation(id); setConfirmId(null); setMsg('Ubicación eliminada.'); reload(); }
    catch (e) { setMsg(humanizeError(e)); }
  }

  if (loading && !data) return <PageLoader />;
  if (error) return <Alert kind="error">{humanizeError(error)}</Alert>;
  if (!data?.length)
    return <Alert>Todavía nadie compartió una ubicación de {name}. Si alguien lo encuentra y decide compartirla, la vas a ver acá y recibirás un aviso.</Alert>;

  return (
    <div className="stack">
      <p className="muted" style={{ margin: 0 }}>Ubicaciones que compartieron voluntariamente quienes escanearon el QR. Se eliminan solas pasados 180 días.</p>
      {msg && <Alert>{msg}</Alert>}
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {data.map((l) => (
          <li key={l.id} className="card" style={{ padding: 16 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <strong><PinIcon size={18} style={{ verticalAlign: '-3px' }} /> {l.kind === 'gps' ? 'Ubicación por GPS' : 'Ubicación escrita'}</strong>
              {newIds.current.has(l.id) && <span className="badge badge-lost">NUEVA</span>}
            </div>
            <div className="muted" style={{ fontSize: 14, margin: '4px 0 10px' }}>{fmt(l.shared_at)}</div>
            {l.kind === 'manual' && <p style={{ margin: '0 0 10px' }}>{l.manual_text}</p>}
            {l.kind === 'gps' && l.latitude != null && l.longitude != null && (
              <p style={{ margin: '0 0 10px' }}>
                {l.latitude.toFixed(5)}, {l.longitude.toFixed(5)}{l.accuracy_m != null && <span className="muted"> · precisión ±{Math.round(l.accuracy_m)} m</span>}
              </p>
            )}
            <div className="row">
              {l.kind === 'gps' && l.latitude != null && l.longitude != null && (
                <a className="btn btn-secondary btn-sm" href={mapUrl(l.latitude, l.longitude)} target="_blank" rel="noopener noreferrer">Ver en el mapa</a>
              )}
              {confirmId === l.id ? (
                <>
                  <Button variant="danger-solid" small onClick={() => remove(l.id)}>Confirmar</Button>
                  <Button variant="secondary" small onClick={() => setConfirmId(null)}>Cancelar</Button>
                </>
              ) : <Button variant="danger" small onClick={() => setConfirmId(l.id)}>Eliminar</Button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
