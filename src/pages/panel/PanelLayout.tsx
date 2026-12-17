import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { Button, LinkButton, Logo } from '../../components/ui';
import BottomNav, { PANEL_LINKS, useUnread } from '../../components/BottomNav';
import { GUIDE_NAME } from '../../lib/directoryData';
import { useAuth } from '../../lib/auth';
import styles from './Panel.module.css';

export default function PanelLayout() {
  const { fullName, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const unread = useUnread();
  const [menuOpen, setMenuOpen] = useState(false);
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
  return (
    <div className={styles.shell}>
      <header className={styles.top}>
        <div className={`container ${styles.topBar}`}>
          <Logo />
          <nav className={styles.deskNav} aria-label="Panel">
            {PANEL_LINKS.map((l) => (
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
      <BottomNav />
    </div>
  );
}
