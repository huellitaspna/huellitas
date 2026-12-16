import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { Button, LinkButton, Logo } from '../../components/ui';
import { BellIcon, PawIcon, PhoneIcon, PinIcon, UserIcon } from '../../components/Icons';
import { GUIDE_NAME } from '../../lib/directoryData';
import { countUnreadNotifications } from '../../lib/api';
import { NOTIFICATIONS_CHANGED } from './LocationsTab';
import { useAuth } from '../../lib/auth';
import styles from './Panel.module.css';

const LINKS = [
  { to: '/panel', end: true, label: 'Mascotas', short: 'Mascotas', icon: <PawIcon size={24} /> },
  { to: '/panel/avisos', end: false, label: 'Avisos', short: 'Avisos', icon: <BellIcon size={24} /> },
  { to: '/panel/telefonos', end: false, label: 'Teléfonos', short: 'Teléfonos', icon: <PhoneIcon size={24} /> },
  { to: '/guia', end: false, label: GUIDE_NAME, short: 'Guía', icon: <PinIcon size={24} /> },
  { to: '/panel/cuenta', end: false, label: 'Cuenta', short: 'Cuenta', icon: <UserIcon size={24} /> },
];

export default function PanelLayout() {
  const { fullName, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);
  const [tick, setTick] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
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
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    const onDoc = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('[data-usermenu]')) setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('click', onDoc);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('click', onDoc); };
  }, [menuOpen]);
  const doSignOut = async () => { await signOut(); navigate('/', { replace: true }); };
  const wide = pathname === '/panel'; // el listado usa todo el ancho; el resto, una columna centrada
  const initial = (fullName ?? '?').trim().charAt(0).toUpperCase() || '?';
  const badge = (to: string) => (to === '/panel/avisos' && unread > 0 ? <span className={styles.badgeDot} aria-label={`${unread} sin leer`}>{unread > 9 ? '9+' : unread}</span> : null);
  return (
    <div className={styles.shell}>
      <header className={styles.top}>
        <div className={`container ${styles.topBar}`}>
          <Logo />
          <nav className={styles.deskNav} aria-label="Panel">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}>
                {l.label}{l.to === '/panel/avisos' && unread > 0 && <span className={styles.badgeInline}>{unread > 9 ? '9+' : unread}</span>}
              </NavLink>
            ))}
          </nav>

          <div className={`row ${styles.deskOnly}`} style={{ gap: 8 }}>
            {fullName && <span className={styles.who}>Hola, {fullName.split(' ')[0]}</span>}
            <LinkButton to="/panel/soporte" variant="ghost" small>Soporte</LinkButton>
            {isAdmin && <LinkButton to="/admin" variant="secondary" small>Administración</LinkButton>}
            <Button variant="secondary" small onClick={doSignOut}>Salir</Button>
          </div>

          <div className={styles.userMenu} data-usermenu>
            <button type="button" className={styles.avatar} aria-haspopup="menu" aria-expanded={menuOpen} aria-label="Menú de la cuenta" onClick={() => setMenuOpen((o) => !o)}>{initial}</button>
            {menuOpen && (
              <div className={styles.popover} role="menu" aria-label="Cuenta">
                {fullName && <div className={styles.popHello}>Hola, {fullName.split(' ')[0]}</div>}
                <Link role="menuitem" to="/guia" className={styles.popItem}>{GUIDE_NAME}</Link>
                <Link role="menuitem" to="/panel/soporte" className={styles.popItem}>Soporte</Link>
                {isAdmin && <Link role="menuitem" to="/admin" className={styles.popItem}>Administración</Link>}
                <button role="menuitem" type="button" className={styles.popItem} onClick={doSignOut}>Cerrar sesión</button>
              </div>
            )}
          </div>
        </div>
      </header>
      <main className={`container ${styles.main}${wide ? '' : ' ' + styles.narrow}`}><Outlet /></main>
      <nav className={styles.bottomNav} aria-label="Panel (móvil)">
        {LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}>
            {l.icon}<span>{l.short}</span>{badge(l.to)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
