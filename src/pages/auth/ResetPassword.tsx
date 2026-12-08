import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { humanizeAuthError } from '../../lib/errors';
import { validatePassword } from '../../lib/validation';
import { Alert, Button, PageLoader, TextField } from '../../components/ui';
import { AuthShell } from './AuthShell';

/** Se llega desde el enlace del correo: supabase-js canjea el código (PKCE) y crea una sesión de recuperación. */
export default function ResetPassword() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <PageLoader />;
  if (!session)
    return (
      <AuthShell title="Enlace no válido">
        <div className="stack">
          <p style={{ margin: 0 }}>El enlace venció o ya fue usado. Pedí uno nuevo.</p>
          <Link to="/recuperar">Solicitar otro enlace</Link>
        </div>
      </AuthShell>
    );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const pwErr = validatePassword(password);
    if (pwErr) return setError(pwErr);
    if (password !== confirm) return setError('Las contraseñas no coinciden.');
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(humanizeAuthError(err));
    navigate('/panel', { replace: true });
  }

  return (
    <AuthShell title="Nueva contraseña">
      <form onSubmit={onSubmit} className="stack" noValidate>
        {error && <Alert kind="error">{error}</Alert>}
        <TextField label="Nueva contraseña" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="Mínimo 10 caracteres, con letras y números." required />
        <TextField label="Repetí la contraseña" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        <Button type="submit" loading={busy} block>Guardar contraseña</Button>
      </form>
    </AuthShell>
  );
}
