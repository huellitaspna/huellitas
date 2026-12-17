// Edge Function pública: el visitante comparte (opcionalmente) dónde encontró al animal.
// Despliegue:  supabase functions deploy share-location --no-verify-jwt
// Secretos:    HASH_SALT (obligatorio)
//              TURNSTILE_SECRET_KEY (recomendado)  ·  ALLOWED_ORIGIN (recomendado)
//              RESEND_API_KEY + MAIL_FROM + PUBLIC_BASE_URL (para el aviso por correo; opcional)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handleShare, type ShareResult } from './handler.ts';

const salt = Deno.env.get('HASH_SALT');
if (!salt) throw new Error('Falta el secreto HASH_SALT');

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY');
const resendKey = Deno.env.get('RESEND_API_KEY');
const mailFrom = Deno.env.get('MAIL_FROM');
const baseUrl = (Deno.env.get('PUBLIC_BASE_URL') ?? '').replace(/\/$/, '');

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

async function verifyCaptcha(token: string | undefined, ip: string): Promise<boolean> {
  if (!token) return false;
  const form = new URLSearchParams({ secret: turnstileSecret!, response: token });
  if (ip !== 'unknown') form.set('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
  const data = await r.json();
  return data?.success === true;
}

// Aviso por correo SIN coordenadas: solo invita a abrir el panel.
async function notify(r: ShareResult): Promise<void> {
  if (!resendKey || !mailFrom || !baseUrl || !r.owner_id) return;
  const { data } = await supabase.auth.admin.getUserById(r.owner_id);
  const to = data?.user?.email;
  if (!to) return;
  const name = r.animal_name ?? 'tu mascota';
  const link = `${baseUrl}/#/panel/mascota/${r.animal_id}?tab=ubicaciones`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: mailFrom,
      to: [to],
      subject: `Alguien compartió una ubicación de ${name}`,
      text: `Alguien escaneó el QR de ${name} y compartió dónde lo encontró.\n\nIngresá a tu panel para verla: ${link}\n\n— Huellitas`,
      html: `<p>Alguien escaneó el QR de <strong>${esc(name)}</strong> y compartió dónde lo encontró.</p><p><a href="${link}">Ver la ubicación en mi panel</a></p><p>— Huellitas</p>`,
    }),
  });
  if (res.ok && r.notification_id) {
    await supabase.from('notifications').update({ email_sent_at: new Date().toISOString() }).eq('id', r.notification_id);
  }
}

Deno.serve((req) =>
  handleShare(req, {
    salt,
    allowedOrigin: Deno.env.get('ALLOWED_ORIGIN') || undefined,
    verifyCaptcha: turnstileSecret ? verifyCaptcha : undefined,
    notify,
    rpc: async (fn, args) => {
      const { data, error } = await supabase.rpc(fn, args);
      return { data, error: error ? { message: error.message } : null };
    },
    log: (msg, err) => {
      const detail = err instanceof Error ? err.message : String(err ?? '');
      console.error(msg, detail);
      // Queda disponible en el panel de administración (mejor esfuerzo: nunca debe romper la respuesta).
      supabase.from('error_logs').insert({ source: 'share-location', message: `${msg}: ${detail}`.slice(0, 2000) }).then(() => {}, () => {});
    },
  }),
);
