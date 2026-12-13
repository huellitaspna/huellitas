import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { PawIcon } from './Icons';
import { STATUS_LABEL } from '../lib/labels';
import type { AnimalStatus } from '../types';

type Variant = 'primary' | 'secondary' | 'dark' | 'ghost' | 'danger' | 'danger-solid';
const cls = (variant: Variant, extra?: string) => `btn btn-${variant}${extra ? ' ' + extra : ''}`;

export function Button({ variant = 'primary', loading, small, block, children, disabled, className, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean; small?: boolean; block?: boolean }) {
  return (
    <button type="button" {...rest} disabled={disabled || loading} aria-busy={loading || undefined}
      className={cls(variant, [small && 'btn-sm', block && 'btn-block', className].filter(Boolean).join(' '))}>
      {loading ? 'Un momento…' : children}
    </button>
  );
}

export function LinkButton({ variant = 'primary', small, block, className, ...rest }:
  LinkProps & { variant?: Variant; small?: boolean; block?: boolean }) {
  return <Link {...rest} className={cls(variant, [small && 'btn-sm', block && 'btn-block', className].filter(Boolean).join(' '))} />;
}

interface FieldWrap { label: string; hint?: string; error?: string; className?: string }

function FieldShell({ label, hint, error, className, id, children }: FieldWrap & { id: string; children: ReactNode }) {
  return (
    <div className={`field${className ? ' ' + className : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && <span className="field-hint" id={`${id}-hint`}>{hint}</span>}
      {error && <p className="field-error" id={`${id}-err`} role="alert">{error}</p>}
    </div>
  );
}

const describe = (id: string, hint?: string, error?: string) => (error ? `${id}-err` : hint ? `${id}-hint` : undefined);

export function TextField({ label, hint, error, className, ...rest }: FieldWrap & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <FieldShell {...{ label, hint, error, className, id }}>
      <input id={id} className="input" aria-invalid={!!error} aria-describedby={describe(id, hint, error)} {...rest} />
    </FieldShell>
  );
}

export function TextArea({ label, hint, error, className, ...rest }: FieldWrap & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <FieldShell {...{ label, hint, error, className, id }}>
      <textarea id={id} className="textarea" aria-invalid={!!error} aria-describedby={describe(id, hint, error)} {...rest} />
    </FieldShell>
  );
}

export function SelectField({ label, hint, error, className, children, ...rest }: FieldWrap & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <FieldShell {...{ label, hint, error, className, id }}>
      <select id={id} className="select" aria-invalid={!!error} aria-describedby={describe(id, hint, error)} {...rest}>{children}</select>
    </FieldShell>
  );
}

export function CheckField({ label, hint, ...rest }: { label: ReactNode; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="check">
      <input type="checkbox" {...rest} />
      <span>{label}{hint && <span className="field-hint" style={{ display: 'block' }}>{hint}</span>}</span>
    </label>
  );
}

export function Alert({ kind = 'info', children }: { kind?: 'error' | 'success' | 'info'; children: ReactNode }) {
  return <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function PageLoader() {
  return <div className="page-loader" role="status" aria-label="Cargando"><div className="spinner" /></div>;
}

export function StatusBadge({ status }: { status: AnimalStatus }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABEL[status].toUpperCase()}</span>;
}

/** El logo siempre lleva a la página principal, haya o no sesión iniciada. */
export function Logo() {
  return (
    <Link to="/" aria-label="HUELLA, ir a la página principal" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minHeight: 44, textDecoration: 'none', color: 'var(--olive-900)', fontWeight: 800, fontSize: 20, letterSpacing: '.02em', flex: 'none' }}>
      <span style={{ width: 38, height: 38, borderRadius: 12, background: 'linear-gradient(135deg,var(--olive-700),var(--olive-500))', color: '#fff', display: 'grid', placeItems: 'center' }}>
        <PawIcon size={22} />
      </span>
      HUELLA
    </Link>
  );
}
