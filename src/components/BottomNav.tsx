import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { BellIcon, PawIcon, PhoneIcon, PinIcon, UserIcon } from './Icons';
import { GUIDE_NAME } from '../lib/directoryData';
import { countUnreadNotifications } from '../lib/api';
import { NOTIFICATIONS_CHANGED } from '../pages/panel/LocationsTab';
import { useAuth } from '../lib/auth';
import styles from './BottomNav.module.css';

export const PANEL_LINKS = [
  { to: '/panel', end: true, label: 'Mascotas', short: 'Mascotas', icon: <PawIcon size={24} /> },
  { to: '/panel/avisos', end: false, label: 'Avisos', short: 'Avisos', icon: <BellIcon size={24} /> },
  { to: '/panel/telefonos', end: false, label: 'Teléfonos', short: 'Teléfonos', icon: <PhoneIcon size={24} /> },
  { to: '/guia', end: false, label: GUIDE_NAME, short: 'Servicios', icon: <PinIcon size={24} /> },
  { to: '/panel/cuenta', end: false, label: 'Cuenta', short: 'Cuenta', icon: <UserIcon size={24} /> },
];

/** Cantidad de avisos sin leer (0 si no hay sesión). */
export function useUnread() {
  const { session } = useAuth();
  const { pathname } = useLocation();
  const [unread, setUnread] = useState(0);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    window.addEventListener(NOTIFICATIONS_CHANGED, bump);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, bump);
  }, []);
  useEffect(() => {
    if (!session) { setUnread(0); return; }
    let active = true;
    countUnreadNotifications().then((n) => { if (active) setUnread(n); }).catch(() => {});
    return () => { active = false; };
  }, [session, pathname, tick]);
  return unread;
}

/** Menú inferior en celular: visible en todas las pantallas mientras haya sesión iniciada. */
export default function BottomNav() {
  const { session } = useAuth();
  const unread = useUnread();
  if (!session) return null;
  return (
    <nav className={styles.bottomNav} aria-label="Panel (móvil)">
      {PANEL_LINKS.map((l) => (
        <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? styles.active : undefined)}>
          {l.icon}<span>{l.short}</span>
          {l.to === '/panel/avisos' && unread > 0 && <span className={styles.badgeDot} aria-label={`${unread} sin leer`}>{unread > 9 ? '9+' : unread}</span>}
        </NavLink>
      ))}
    </nav>
  );
}
