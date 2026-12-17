import { Link, NavLink, Outlet } from 'react-router-dom';
import { Logo } from '../../components/ui';
import BottomNav from '../../components/BottomNav';
import styles from './Admin.module.css';

const LINKS = [
  { to: '/admin', end: true, label: 'Resumen' },
  { to: '/admin/usuarios', end: false, label: 'Usuarios' },
  { to: '/admin/qr', end: false, label: 'Códigos QR' },
  { to: '/admin/guia', end: false, label: 'Servicios' },
  { to: '/admin/soporte', end: false, label: 'Soporte' },
  { to: '/admin/errores', end: false, label: 'Errores' },
  { to: '/admin/auditoria', end: false, label: 'Auditoría' },
  { to: '/admin/parametros', end: false, label: 'Parámetros' },
  { to: '/guia', end: false, label: 'Ver sección pública ↗' },
];

export default function AdminLayout() {
  return (
    <div className={styles.shell}>
      <header className={styles.top}>
        <div className={`container ${styles.topBar}`}>
          <div className={styles.brand}><Logo /><span className={styles.tag}>ADMIN</span></div>
          <Link to="/panel" className={styles.back}>← Mi panel</Link>
        </div>
        <div className={`container ${styles.navRow}`}>
          <nav className={styles.nav} aria-label="Administración">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? styles.active : undefined)}>{l.label}</NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className={`container ${styles.main}`}><Outlet /></main>
      <BottomNav />
    </div>
  );
}
