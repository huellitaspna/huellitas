import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { appUrl } from '../../lib/appUrl';
import { humanizeAuthError } from '../../lib/errors';
import { isValidEmail, validatePassword, type FieldErrors } from '../../lib/validation';
import { Alert, Button, CheckField, TextField } from '../../components/ui';
import { Turnstile, useCaptcha } from '../../components/Turnstile';
import { AuthShell } from './AuthShell';

type Key = 'fullName' | 'email' | 'password' | 'confirm' | 'terms';

export default function Register() {
  const navigate = useNavigate();
  const captcha = useCaptcha();
  const [v, setV] = useState({ fullName: '', email: '', password: '', confirm: '' });
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<FieldErrors<Key>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errs: FieldErrors<Key> = {};
    if (v.fullName.trim().length < 2) errs.fullName = 'Ingresá tu nombre.';
    if (!isValidEmail(v.email)) errs.email = 'Ingresá un correo válido.';
    const pwErr = validatePassword(v.password);
    if (pwErr) errs.password = pwErr;
    if (v.confirm !== v.password) errs.confirm = 'Las contraseñas no coinciden.';
    if (!terms) errs.terms = 'Tenés que aceptar los términos y la política de privacidad.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (captcha.enabled && !captcha.token) return setFormError('Esperá a que termine la verificación de seguridad.');

    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: v.email.trim(),
      password: v.password,
      options: {
        data: { full_name: v.fullName.trim() },
        emailRedirectTo: appUrl('/panel'),
        captchaToken: captcha.token,
      },
    });
    setBusy(false);
    if (error) {
      captcha.reset();
      return setFormError(humanizeAuthError(error));
    }
    // Con verificación de correo activa no hay sesión hasta confirmar. (Si el correo ya existía, la respuesta es igual a propósito.)
    navigate(data.session ? '/panel' : '/verificar-correo', { replace: true, state: { email: v.email.trim() } });
  }

  return (
    <AuthShell title="Crear cuenta" subtitle="Es gratis y lleva un minuto.">
      <form onSubmit={onSubmit} className="stack" noValidate>
        {formError && <Alert kind="error">{formError}</Alert>}
        <TextField label="Tu nombre" autoComplete="name" value={v.fullName} onChange={set('fullName')} error={errors.fullName} hint="Es el nombre que verá quien encuentre a tu mascota." maxLength={100} required />
        <TextField label="Correo electrónico" type="email" autoComplete="email" inputMode="email" value={v.email} onChange={set('email')} error={errors.email} required />
        <TextField label="Contraseña" type="password" autoComplete="new-password" value={v.password} onChange={set('password')} error={errors.password} hint="Mínimo 10 caracteres, con letras y números." required />
        <TextField label="Repetí la contraseña" type="password" autoComplete="new-password" value={v.confirm} onChange={set('confirm')} error={errors.confirm} required />
        <div>
          <CheckField checked={terms} onChange={(e) => setTerms(e.target.checked)}
            label={<>Acepto los <Link to="/terminos" target="_blank">términos de uso</Link> y la <Link to="/privacidad" target="_blank">política de privacidad</Link>.</>} />
          {errors.terms && <p className="field-error" role="alert">{errors.terms}</p>}
        </div>
        <Turnstile onToken={captcha.setToken} version={captcha.version} />
        <Button type="submit" loading={busy} block>Crear cuenta</Button>
        <p style={{ margin: 0 }} className="muted">¿Ya tenés cuenta? <Link to="/login">Iniciá sesión</Link></p>
      </form>
    </AuthShell>
  );
}
