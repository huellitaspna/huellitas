import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { humanizeAuthError } from '../../lib/errors';
import { isValidEmail } from '../../lib/validation';
import { Alert, Button, TextField } from '../../components/ui';
import { Turnstile, useCaptcha } from '../../components/Turnstile';
import { AuthShell } from './AuthShell';

export default function Login() {
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const captcha = useCaptcha();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notConfirmed, setNotConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotConfirmed(false);
    if (!isValidEmail(email) || !password) return setError('Ingresá tu correo y tu contraseña.');
    if (captcha.enabled && !captcha.token) return setError('Esperá a que termine la verificación de seguridad.');
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({
      email: email.trim(), password, options: { captchaToken: captcha.token },
    });
    setBusy(false);
    if (err) {
      captcha.reset();
      setNotConfirmed(err.message.toLowerCase().includes('email not confirmed'));
      return setError(humanizeAuthError(err));
    }
    navigate(from && from.startsWith('/panel') ? from : '/panel', { replace: true });
  }

  return (
    <AuthShell title="Iniciar sesión" subtitle="Entrá para administrar a tus mascotas.">
      <form onSubmit={onSubmit} className="stack" noValidate>
        {error && <Alert kind="error">{error}</Alert>}
        {notConfirmed && <p style={{ margin: 0 }}><Link to="/verificar-correo" state={{ email: email.trim() }}>Reenviar correo de verificación</Link></p>}
        <TextField label="Correo electrónico" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <TextField label="Contraseña" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Turnstile onToken={captcha.setToken} version={captcha.version} />
        <Button type="submit" loading={busy} block>Ingresar</Button>
        <p style={{ margin: 0 }}><Link to="/recuperar">Olvidé mi contraseña</Link></p>
        <p style={{ margin: 0 }} className="muted">¿No tenés cuenta? <Link to="/registro">Creá una gratis</Link></p>
      </form>
    </AuthShell>
  );
}
