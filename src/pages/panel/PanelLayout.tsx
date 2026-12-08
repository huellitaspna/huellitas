import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Button, Logo } from '../../components/ui';
import { PawIcon, PhoneIcon, UserIcon } from '../../components/Icons';
import { useAuth } from '../../lib/auth';
import styles from './Panel.module.css';

const LINKS = [
  { to: '/panel', end: true, label: 'Mascotas', icon: <PawIcon size={24} /> },
  { to: '/panel/telefonos', end: false, label: 'Teléfonos', icon: <PhoneIcon size={24} /> },
  { to: '/panel/cuenta', end: false, label: 'Cuenta', icon: <UserIcon size={24} /> },
];

export default function PanelLayout() {
  const { fullName, signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <div className={styles.shell}>
      <header className={styles.top}>
        <div className={`container ${styles.topBar}`}>
          <Logo to="/panel" />
          <nav className={styles.deskNav} aria-label="Panel">
            {LINKS.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? styles.active : undefined)}>{l.label}</NavLink>)}
          </nav>
          <div className="row" style={{ gap: 10 }}>
            {fullName && <span className={styles.who}>Hola, {fullName.split(' ')[0]}</span>}
            <Button variant="secondary" small onClick={async () => { await signOut(); navigate('/', { replace: true }); }}>Salir</Button>
          </div>
        </div>
      </header>
      <main className={`container ${styles.main}`}><Outlet /></main>
      <nav className={styles.bottomNav} aria-label="Panel (móvil)">
        {LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? styles.active : undefined)}>
            {l.icon}<span>{l.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
