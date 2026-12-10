import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Button, LinkButton, Logo } from '../../components/ui';
import { BellIcon, PawIcon, PhoneIcon, UserIcon } from '../../components/Icons';
import { countUnreadNotifications } from '../../lib/api';
import { NOTIFICATIONS_CHANGED } from './LocationsTab';
import { useAuth } from '../../lib/auth';
import styles from './Panel.module.css';

const LINKS = [
  { to: '/panel', end: true, label: 'Mascotas', icon: <PawIcon size={24} /> },
  { to: '/panel/avisos', end: false, label: 'Avisos', icon: <BellIcon size={24} /> },
  { to: '/panel/telefonos', end: false, label: 'Teléfonos', icon: <PhoneIcon size={24} /> },
  { to: '/panel/cuenta', end: false, label: 'Cuenta', icon: <UserIcon size={24} /> },
];

export default function PanelLayout() {
  const { fullName, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    window.addEventListener(NOTIFICATIONS_CHANGED, bump);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, bump);
  }, []);
  useEffect(() => {
    let active = true;
    countUnreadNotifications().then((n) => { if (active) setUnread(n); }).catch(() => {});
    return () => { active = false; };
  }, [pathname, tick]);
  const badge = (to: string) => (to === '/panel/avisos' && unread > 0 ? <span className={styles.badgeDot} aria-label={`${unread} sin leer`}>{unread > 9 ? '9+' : unread}</span> : null);
  return (
    <div className={styles.shell}>
      <header className={styles.top}>
        <div className={`container ${styles.topBar}`}>
          <Logo to="/panel" />
          <nav className={styles.deskNav} aria-label="Panel">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}>
                {l.label}{l.to === '/panel/avisos' && unread > 0 && <span className={styles.badgeInline}>{unread > 9 ? '9+' : unread}</span>}
              </NavLink>
            ))}
          </nav>
          <div className="row" style={{ gap: 10 }}>
            {fullName && <span className={styles.who}>Hola, {fullName.split(' ')[0]}</span>}
            {isAdmin && <LinkButton to="/admin" variant="secondary" small>Administración</LinkButton>}
            <Button variant="secondary" small onClick={async () => { await signOut(); navigate('/', { replace: true }); }}>Salir</Button>
          </div>
        </div>
      </header>
      <main className={`container ${styles.main}`}><Outlet /></main>
      <nav className={styles.bottomNav} aria-label="Panel (móvil)">
        {LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}>
            {l.icon}<span>{l.label}</span>{badge(l.to)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
