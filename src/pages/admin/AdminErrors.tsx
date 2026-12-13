import { useState } from 'react';
import { listErrors } from '../../lib/adminApi';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { fmtDateTime } from '../../lib/format';
import { Alert, Button, PageLoader, SelectField } from '../../components/ui';
import { PAGE_SIZE, Pager } from './parts';
import styles from './Admin.module.css';

export default function AdminErrors() {
  const [source, setSource] = useState('');
  const [offset, setOffset] = useState(0);
  const { data, error, loading, reload } = useLoad(() => listErrors(source, PAGE_SIZE, offset), [source, offset]);
  return (
    <>
      <div className={styles.head}><h1>Errores del sistema</h1><Button variant="secondary" small onClick={reload} loading={loading}>Actualizar</Button></div>
      <Alert>Acá aparecen los fallos internos de la ficha pública y del envío de ubicaciones. No contienen datos personales. Se borran solos pasado el plazo de conservación.</Alert>
      <div className={styles.filters} style={{ marginTop: 16 }}>
        <SelectField label="Origen" value={source} onChange={(e) => { setSource(e.target.value); setOffset(0); }}>
          <option value="">Todos</option><option value="public-profile">Ficha pública</option><option value="share-location">Envío de ubicación</option>
        </SelectField>
      </div>
      {loading && !data && <PageLoader />}
      {error != null && <Alert kind="error">{humanizeError(error)}</Alert>}
      {data && (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className="sr-only">Errores recientes</caption>
              <thead><tr><th>Fecha</th><th>Origen</th><th>Mensaje</th></tr></thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id}><td data-label="Fecha" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(r.occurred_at)}</td><td data-label="Origen" className={styles.mono}>{r.source}</td><td data-label="Mensaje" style={{ overflowWrap: 'anywhere' }}>{r.message}</td></tr>
                ))}
                {data.rows.length === 0 && <tr><td colSpan={3} className="muted">Sin errores registrados. 🎉</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager total={data.total} offset={offset} onChange={setOffset} />
        </>
      )}
    </>
  );
}
