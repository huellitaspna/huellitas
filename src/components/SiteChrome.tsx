import { Link } from 'react-router-dom';
import { Logo, LinkButton } from './ui';
import { useAuth } from '../lib/auth';
import { GUIDE_NAME } from '../lib/directoryData';
import styles from './SiteChrome.module.css';

export interface NavAnchor { id: string; label: string }

export function SiteHeader({ anchors = [], onAnchor }: { anchors?: NavAnchor[]; onAnchor?: (id: string) => void }) {
  const { session } = useAuth();
  return (
    <header className={styles.header}>
      <div className={`container ${styles.bar}`}>
        <Logo />
        <nav className={styles.nav} aria-label="Principal">
          {anchors.map((a) => (
            <button key={a.id} type="button" className={styles.anchor} onClick={() => onAnchor?.(a.id)}>{a.label}</button>
          ))}
          <Link to="/guia" className={styles.login}>{GUIDE_NAME}</Link>
          {session ? (
            <LinkButton to="/panel" small>Ir a mi panel</LinkButton>
          ) : (
            <>
              <Link to="/login" className={styles.login}>Iniciar sesión</Link>
              <LinkButton to="/registro" small>Crear cuenta gratis</LinkButton>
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
        <div>
          <Logo />
          <p className="muted" style={{ maxWidth: 280, fontSize: 14 }}>Identificación universal de animales mediante códigos QR.</p>
        </div>
        <div className={styles.cols}>
          <div className={styles.col}>
            <strong>Plataforma</strong>
            {onAnchor && <button type="button" className={styles.anchor} onClick={() => onAnchor('como-funciona')}>Cómo funciona</button>}
            {onAnchor && <button type="button" className={styles.anchor} onClick={() => onAnchor('beneficios')}>Beneficios</button>}
            <Link to="/guia">{GUIDE_NAME}</Link>
            <Link to="/registro">Crear cuenta</Link>
            <Link to="/login">Iniciar sesión</Link>
          </div>
          <div className={styles.col}>
            <strong>Soporte</strong>
            {onAnchor && <button type="button" className={styles.anchor} onClick={() => onAnchor('preguntas')}>Preguntas frecuentes</button>}
            <Link to="/privacidad">Privacidad</Link>
            <Link to="/terminos">Términos de uso</Link>
          </div>
        </div>
      </div>
      <div className={`container muted ${styles.copy}`}>© {new Date().getFullYear()} HUELLA. Todos los derechos reservados.</div>
    </footer>
  );
}
