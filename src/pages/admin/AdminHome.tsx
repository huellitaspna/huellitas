import { Link } from 'react-router-dom';
import { adminStats, directorySummary } from '../../lib/adminApi';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { fmtDateTime, fmtNum } from '../../lib/format';
import { STATUS_LABEL } from '../../lib/labels';
import { Alert, Button, PageLoader } from '../../components/ui';
import type { AnimalStatus } from '../../types';
import { BarChart } from './parts';
import styles from './Admin.module.css';

const Row = ({ label, value }: { label: string; value: number }) => (
  <div className={styles.kv}><span>{label}</span><b>{fmtNum(value)}</b></div>
);

export default function AdminHome() {
  const { data: s, error, loading, reload } = useLoad(adminStats, []);
  const guide = useLoad(() => directorySummary().catch(() => null), []);
  if (loading && !s) return <PageLoader />;
  if (error) return <Alert kind="error">{humanizeError(error)}</Alert>;
  if (!s) return null;
  const maxSpecies = Math.max(1, ...s.animals.by_species.map((x) => x.count));

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1>Resumen</h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>Solo totales: no se muestran nombres ni datos de las fichas. Actualizado el {fmtDateTime(s.generated_at)}</p>
        </div>
        <Button variant="secondary" small onClick={reload} loading={loading}>Actualizar</Button>
      </div>

      <div className={styles.cards}>
        <section className={`card ${styles.stat}`} aria-label="Usuarios">
          <h2>Usuarios</h2>
          <div className={styles.big}>{fmtNum(s.users.total)}</div>
          <Row label="Nuevos (7 días)" value={s.users.new_7d} />
          <Row label="Nuevos (30 días)" value={s.users.new_30d} />
          <Row label="Cuentas suspendidas" value={s.users.suspended} />
        </section>

        <section className={`card ${styles.stat}`} aria-label="Animales">
          <h2>Animales registrados</h2>
          <div className={styles.big}>{fmtNum(s.animals.total)}</div>
          {(Object.keys(STATUS_LABEL) as AnimalStatus[]).map((k) => <Row key={k} label={STATUS_LABEL[k]} value={s.animals.by_status[k] ?? 0} />)}
          <Row label="Altas (7 días)" value={s.animals.new_7d} />
          <Row label="Altas (30 días)" value={s.animals.new_30d} />
        </section>

        <section className={`card ${styles.stat}`} aria-label="Perdidos">
          <h2>Perdidos</h2>
          <div className={styles.big}>{fmtNum(s.lost.now)}</div>
          <div className={styles.sub}>perdidos en este momento</div>
          <Row label="Declarados perdidos (7 días)" value={s.lost.declared_7d} />
          <Row label="Declarados perdidos (30 días)" value={s.lost.declared_30d} />
        </section>

        <section className={`card ${styles.stat}`} aria-label="Reencuentros declarados">
          <h2>Reencuentros declarados</h2>
          <div className={styles.big}>{fmtNum(s.reunions_declared.total)}</div>
          <div className={styles.sub}>en total</div>
          <Row label="Últimos 7 días" value={s.reunions_declared.d7} />
          <Row label="Últimos 30 días" value={s.reunions_declared.d30} />
          <p className={styles.note}>Lo informa cada responsable al pasar a su animal de «perdido» a «activo» o «encontrado». Huellitas no verifica devoluciones.</p>
        </section>

        <section className={`card ${styles.stat}`} aria-label="Códigos QR">
          <h2>Códigos QR</h2>
          <div className={styles.big}>{fmtNum(s.qr.active)}</div>
          <div className={styles.sub}>activos</div>
          <Row label="Reemplazados" value={s.qr.replaced} />
          <Row label="Suspendidos" value={s.qr.suspended} />
          <p className={styles.note}><Link to="/admin/qr">Supervisar códigos →</Link></p>
        </section>

        <section className={`card ${styles.stat}`} aria-label="Actividad">
          <h2>Actividad</h2>
          <Row label="Escaneos (7 días)" value={s.activity.scans_7d} />
          <Row label="Escaneos (30 días)" value={s.activity.scans_30d} />
          <Row label="Ubicaciones compartidas (7 días)" value={s.activity.locations_7d} />
          <Row label="Ubicaciones compartidas (30 días)" value={s.activity.locations_30d} />
          <p className={styles.note}>Los escaneos y las ubicaciones se borran automáticamente pasado el plazo de conservación (ver Parámetros).</p>
        </section>

        <section className={`card ${styles.stat}`} aria-label="Operación">
          <h2>Operación</h2>
          <div className={styles.kv} style={{ borderTop: 0 }}><span><Link to="/admin/soporte">Solicitudes abiertas</Link></span><b>{fmtNum(s.operations.open_tickets)}</b></div>
          <div className={styles.kv}><span><Link to="/admin/errores">Errores (24 horas)</Link></span><b>{fmtNum(s.operations.errors_24h)}</b></div>
          <Row label="Errores (7 días)" value={s.operations.errors_7d} />
        </section>

        {guide.data && (
          <section className={`card ${styles.stat}`} aria-label="Guía de servicios">
            <h2>Guía de servicios</h2>
            <div className={styles.big}>{fmtNum(guide.data.live)}</div>
            <div className={styles.sub}>avisos vigentes</div>
            <div className={styles.kv}><span><Link to="/admin/guia?estado=expiring">Por vencer (7 días)</Link></span><b>{fmtNum(guide.data.expiring_7d)}</b></div>
            <div className={styles.kv}><span><Link to="/admin/guia?estado=expired">Vencidos</Link></span><b>{fmtNum(guide.data.expired)}</b></div>
            <Row label="Pausados" value={guide.data.paused} />
          </section>
        )}

        <section className={`card ${styles.stat}`} aria-label="Animales por tipo">
          <h2>Por tipo de animal</h2>
          {s.animals.by_species.length === 0 ? <p className="muted">Todavía no hay animales.</p> : (
            <ul className={styles.species}>
              {s.animals.by_species.map((x) => (
                <li key={x.name}><span>{x.name}</span><b>{fmtNum(x.count)}</b>
                  <span className={styles.meter} aria-hidden="true"><span style={{ width: `${(x.count / maxSpecies) * 100}%` }} /></span></li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className={styles.charts}>
        <div className="card"><BarChart title="Altas de animales" days={s.series.days} values={s.series.new_animals} /></div>
        <div className="card"><BarChart title="Declarados perdidos" days={s.series.days} values={s.series.lost_declared} /></div>
        <div className="card"><BarChart title="Escaneos" days={s.series.days} values={s.series.scans} /></div>
      </div>
    </>
  );
}
