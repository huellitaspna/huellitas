import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Logo, LinkButton } from './ui';
import { CloseIcon, MenuIcon } from './Icons';
import { useAuth } from '../lib/auth';
import { GUIDE_NAME } from '../lib/directoryData';
import styles from './SiteChrome.module.css';

export interface NavAnchor { id: string; label: string }

/** Cabecera pública: en celular una sola fila con menú desplegable; en pantalla ancha, navegación en línea. */
export function SiteHeader({ anchors = [], onAnchor }: { anchors?: NavAnchor[]; onAnchor?: (id: string) => void }) {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname, search } = useLocation();

  useEffect(() => { setOpen(false); }, [pathname, search]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className={styles.header}>
      <div className={`container ${styles.bar}`}>
        <Logo />
        <button type="button" className={styles.menuBtn} aria-expanded={open} aria-controls="site-menu" aria-label={open ? 'Cerrar menú' : 'Abrir menú'} onClick={() => setOpen((o) => !o)}>
          {open ? <CloseIcon size={26} /> : <MenuIcon size={26} />}
        </button>
        <nav id="site-menu" className={`${styles.nav}${open ? ' ' + styles.open : ''}`} aria-label="Principal">
          {anchors.map((a) => (
            <button key={a.id} type="button" className={styles.link} onClick={() => { setOpen(false); onAnchor?.(a.id); }}>{a.label}</button>
          ))}
          <Link to="/guia" className={styles.link}>{GUIDE_NAME}</Link>
          {session ? (
            <LinkButton to="/panel" small className={styles.cta}>Ir a mi panel</LinkButton>
          ) : (
            <>
              <Link to="/login" className={styles.link}>Iniciar sesión</Link>
              <LinkButton to="/registro" small className={styles.cta}>Crear cuenta gratis</LinkButton>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ onAnchor }: { onAnchor?: (id: string) => void }) {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.footerGrid}`}>
        <div className={styles.brand}>
          <Logo />
          <p className="muted">Identificación universal de animales mediante códigos QR.</p>
        </div>
        <div className={styles.col}>
          <strong>Plataforma</strong>
          {onAnchor && <button type="button" className={styles.flink} onClick={() => onAnchor('como-funciona')}>Cómo funciona</button>}
          {onAnchor && <button type="button" className={styles.flink} onClick={() => onAnchor('beneficios')}>Beneficios</button>}
          <Link to="/guia" className={styles.flink}>{GUIDE_NAME}</Link>
          <Link to="/registro" className={styles.flink}>Crear cuenta</Link>
          <Link to="/login" className={styles.flink}>Iniciar sesión</Link>
        </div>
        <div className={styles.col}>
          <strong>Soporte</strong>
          {onAnchor && <button type="button" className={styles.flink} onClick={() => onAnchor('preguntas')}>Preguntas frecuentes</button>}
          <Link to="/privacidad" className={styles.flink}>Privacidad</Link>
          <Link to="/terminos" className={styles.flink}>Términos de uso</Link>
        </div>
      </div>
      <div className={`container muted ${styles.copy}`}>© {new Date().getFullYear()} HUELLA. Todos los derechos reservados.</div>
    </footer>
  );
}
