import { useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { updateProfileName } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { humanizeAuthError, humanizeError } from '../../lib/errors';
import { validatePassword } from '../../lib/validation';
import { Link } from 'react-router-dom';
import { Alert, Button, TextField } from '../../components/ui';

export default function Account() {
  const { user, fullName, setFullName } = useAuth();
  const [name, setName] = useState(fullName ?? '');
  const [nameMsg, setNameMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [nameBusy, setNameBusy] = useState(false);
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [pwMsg, setPwMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 2 || n.length > 100) return setNameMsg({ kind: 'error', text: 'Ingresá un nombre de entre 2 y 100 caracteres.' });
    setNameBusy(true);
    try { await updateProfileName(user!.id, n); setFullName(n); setNameMsg({ kind: 'success', text: 'Nombre actualizado.' }); }
    catch (err) { setNameMsg({ kind: 'error', text: humanizeError(err) }); }
    finally { setNameBusy(false); }
  }

  async function savePw(e: FormEvent) {
    e.preventDefault();
    const err = validatePassword(pw);
    if (err) return setPwMsg({ kind: 'error', text: err });
    if (pw !== pw2) return setPwMsg({ kind: 'error', text: 'Las contraseñas no coinciden.' });
    setPwBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setPwBusy(false);
    if (error) return setPwMsg({ kind: 'error', text: humanizeAuthError(error) });
    setPw(''); setPw2('');
    setPwMsg({ kind: 'success', text: 'Contraseña actualizada.' });
  }

  return (
    <div className="stack" style={{ maxWidth: 560, gap: 24 }}>
      <h1 style={{ margin: 0 }}>Mi cuenta</h1>
      <form onSubmit={saveName} className="card stack" noValidate>
        <h2 style={{ margin: 0, fontSize: 20 }}>Datos personales</h2>
        {nameMsg && <Alert kind={nameMsg.kind}>{nameMsg.text}</Alert>}
        <TextField label="Correo electrónico" value={user?.email ?? ''} readOnly disabled hint="Tu correo es tu usuario y no se puede cambiar desde acá." />
        <TextField label="Nombre" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} hint="Es el nombre que verá quien encuentre a tus mascotas." required />
        <div><Button type="submit" loading={nameBusy}>Guardar nombre</Button></div>
      </form>
      <p style={{ margin: 0 }}>¿Necesitás ayuda? <Link to="/panel/soporte">Escribinos a Soporte</Link>.</p>
      <form onSubmit={savePw} className="card stack" noValidate>
        <h2 style={{ margin: 0, fontSize: 20 }}>Cambiar contraseña</h2>
        {pwMsg && <Alert kind={pwMsg.kind}>{pwMsg.text}</Alert>}
        <TextField label="Nueva contraseña" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} hint="Mínimo 10 caracteres, con letras y números." />
        <TextField label="Repetí la contraseña" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        <div><Button type="submit" loading={pwBusy}>Cambiar contraseña</Button></div>
      </form>
    </div>
  );
}
