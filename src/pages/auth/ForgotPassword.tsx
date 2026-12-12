import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { appUrl } from '../../lib/appUrl';
import { humanizeAuthError } from '../../lib/errors';
import { isValidEmail } from '../../lib/validation';
import { Alert, Button, TextField } from '../../components/ui';
import { Turnstile, useCaptcha } from '../../components/Turnstile';
import { AuthShell } from './AuthShell';

export default function ForgotPassword() {
  const captcha = useCaptcha();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isValidEmail(email)) return setError('Ingresá un correo válido.');
    if (captcha.enabled && !captcha.token) return setError('Esperá a que termine la verificación de seguridad.');
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: appUrl('/restablecer'),
      captchaToken: captcha.token,
    });
    setBusy(false);
    if (err && !err.message.toLowerCase().includes('not found')) {
      captcha.reset();
      return setError(humanizeAuthError(err));
    }
    setSent(true); // Mensaje idéntico exista o no la cuenta (no revela qué correos están registrados).
  }

  return (
    <AuthShell title="Recuperar contraseña" subtitle="Te enviaremos un enlace para elegir una nueva.">
      {sent ? (
        <div className="stack">
          <Alert kind="success">Si el correo está registrado, te enviamos un enlace para restablecer la contraseña.</Alert>
          <Link to="/login">Volver a iniciar sesión</Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="stack" noValidate>
          {error && <Alert kind="error">{error}</Alert>}
          <TextField label="Correo electrónico" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Turnstile onToken={captcha.setToken} version={captcha.version} />
          <Button type="submit" loading={busy} block>Enviar enlace</Button>
          <p style={{ margin: 0 }}><Link to="/login">Volver</Link></p>
        </form>
      )}
    </AuthShell>
  );
}
