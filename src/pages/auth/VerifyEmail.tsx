import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { appUrl } from '../../lib/appUrl';
import { humanizeAuthError } from '../../lib/errors';
import { Alert, Button } from '../../components/ui';
import { AuthShell } from './AuthShell';

export default function VerifyEmail() {
  const email = (useLocation().state as { email?: string } | null)?.email;
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function resend() {
    if (!email) return;
    setBusy(true);
    const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: appUrl('/panel') } });
    setBusy(false);
    setMsg(error ? { kind: 'error', text: humanizeAuthError(error) } : { kind: 'success', text: 'Listo, te reenviamos el correo.' });
  }

  return (
    <AuthShell title="Revisá tu correo" subtitle={email ? `Te enviamos un enlace de verificación a ${email}.` : 'Te enviamos un enlace de verificación.'}>
      <div className="stack">
        <p style={{ margin: 0 }}>Abrilo para activar tu cuenta. Si no lo ves, mirá en la carpeta de spam.</p>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        {email && <Button variant="secondary" onClick={resend} loading={busy} block>Reenviar correo</Button>}
        <p style={{ margin: 0 }}><Link to="/login">Volver a iniciar sesión</Link></p>
      </div>
    </AuthShell>
  );
}
