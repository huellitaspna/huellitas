import { NavLink, Outlet } from 'react-router-dom';
import { Link } from 'react-router-dom';
import styles from './Admin.module.css';

const LINKS = [
  { to: '/admin', end: true, label: 'Resumen' },
  { to: '/admin/usuarios', end: false, label: 'Usuarios' },
  { to: '/admin/qr', end: false, label: 'Códigos QR' },
  { to: '/admin/guia', end: false, label: 'Guía' },
  { to: '/admin/soporte', end: false, label: 'Soporte' },
  { to: '/admin/errores', end: false, label: 'Errores' },
  { to: '/admin/auditoria', end: false, label: 'Auditoría' },
  { to: '/admin/parametros', end: false, label: 'Parámetros' },
];

export default function AdminLayout() {
  return (
    <div className={styles.shell}>
      <header className={styles.top}>
        <div className={`container ${styles.topBar}`}>
          <span className={styles.brand}>HUELLA <span className={styles.tag}>ADMIN</span></span>
          <nav className={styles.nav} aria-label="Administración">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? styles.active : undefined)}>{l.label}</NavLink>
            ))}
          </nav>
          <Link to="/panel" className={styles.back}>← Mi panel</Link>
        </div>
      </header>
      <main className={`container ${styles.main}`}><Outlet /></main>
    </div>
  );
}
