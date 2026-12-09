import { h } from './dom';
import type { ShareOutcome, SharePayload } from './types';

export interface ShareDeps {
  submit: (payload: SharePayload) => Promise<ShareOutcome>;
  getPosition: () => Promise<{ lat: number; lng: number; accuracy: number | null }>;
  /** Clave de Turnstile; si no hay, no se muestra captcha. */
  captcha?: { mount: (el: HTMLElement) => void; token: () => string | undefined; reset: () => void };
}

const MSG: Record<ShareOutcome, string> = {
  ok: '¡Gracias! Le avisamos al responsable.',
  rate_limited: 'Enviaste varias ubicaciones seguidas. Esperá unos minutos y probá de nuevo.',
  captcha_failed: 'No pudimos verificar que sos una persona. Probá de nuevo.',
  unavailable: 'Esta ficha no puede recibir ubicaciones.',
  not_found: 'Esta ficha ya no está disponible.',
  error: 'No pudimos enviar la ubicación. Revisá tu conexión y probá de nuevo.',
};

/**
 * Ubicación voluntaria. Principios: nada se pide ni se envía hasta que la persona lo decide;
 * el GPS se lee una sola vez (sin seguimiento ni segundo plano); si no envía, no se guarda nada.
 */
export function mountShare(slot: HTMLElement, deps: ShareDeps): void {
  const title = h('h2', {}, 'Avisar dónde lo encontraste');
  const toggle = h('button', { type: 'button', class: 'btn btn-outline', 'aria-expanded': 'false', 'aria-controls': 'share-panel' }, 'Compartir ubicación');
  const panel = h('div', { id: 'share-panel', hidden: true, class: 'share-panel' });
  const status = h('p', { class: 'share-status', role: 'status' });
  slot.append(title, h('p', { class: 'note' }, 'Es opcional: no hace falta para llamar o escribir. Solo la enviamos si vos lo autorizás.'), toggle, panel, status);

  let busy = false;
  const say = (text: string, ok = false) => { status.textContent = text; status.className = ok ? 'share-status share-ok' : 'share-status'; };

  const gpsBtn = h('button', { type: 'button', class: 'btn btn-primary' }, 'Usar mi ubicación actual');
  const gpsResult = h('div', { class: 'gps-result', hidden: true });
  const textArea = h('textarea', { id: 'share-text', maxlength: '300', rows: '3', placeholder: 'Ej.: Plaza San Martín, frente a la fuente' });
  const sendText = h('button', { type: 'button', class: 'btn btn-outline' }, 'Enviar esta referencia');
  const captchaBox = h('div', { class: 'captcha' });

  panel.append(
    h('p', { class: 'fine' }, 'Si no la enviás, no guardamos nada. No hacemos seguimiento ni pedimos tu ubicación en segundo plano.'),
    gpsBtn, gpsResult,
    h('p', { class: 'or' }, 'o escribí dónde estás'),
    h('label', { for: 'share-text' }, 'Dirección o referencia del lugar'), textArea, sendText,
    captchaBox,
  );
  deps.captcha?.mount(captchaBox);

  toggle.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  });

  async function send(payload: SharePayload, buttons: HTMLButtonElement[]) {
    if (busy) return;
    if (deps.captcha && !deps.captcha.token()) return say('Esperá un momento a que termine la verificación de seguridad.');
    busy = true;
    buttons.forEach((b) => (b.disabled = true));
    say('Enviando…');
    const outcome = await deps.submit({ ...payload, captchaToken: deps.captcha?.token() });
    busy = false;
    buttons.forEach((b) => (b.disabled = false));
    if (outcome === 'ok') {
      say(MSG.ok, true);
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      toggle.disabled = true;
      textArea.value = '';
    } else {
      say(MSG[outcome]);
      deps.captcha?.reset();
    }
  }

  gpsBtn.addEventListener('click', async () => {
    if (busy) return;
    say('Pidiendo permiso para usar tu ubicación…');
    gpsBtn.disabled = true;
    try {
      const pos = await deps.getPosition(); // una sola lectura, solo tras tocar el botón
      say('');
      gpsResult.hidden = false;
      gpsResult.replaceChildren(
        h('p', {}, pos.accuracy != null ? `Ubicación obtenida (precisión ±${Math.round(pos.accuracy)} m). Todavía no se envió.` : 'Ubicación obtenida. Todavía no se envió.'),
      );
      const confirm = h('button', { type: 'button', class: 'btn btn-primary' }, 'Enviar al responsable');
      const cancel = h('button', { type: 'button', class: 'btn btn-outline' }, 'Cancelar');
      confirm.addEventListener('click', () => send({ kind: 'gps', lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy }, [confirm, cancel, gpsBtn, sendText]));
      cancel.addEventListener('click', () => { gpsResult.hidden = true; gpsResult.replaceChildren(); say('No se envió nada.'); });
      gpsResult.append(h('div', { class: 'row' }, confirm, cancel));
    } catch {
      say('No pudimos acceder a tu ubicación. Podés escribir dónde estás en el campo de abajo.');
    } finally {
      gpsBtn.disabled = false;
    }
  });

  sendText.addEventListener('click', () => {
    const text = textArea.value.trim();
    if (text.length < 3) return say('Escribí una referencia de al menos 3 caracteres.');
    void send({ kind: 'manual', text }, [sendText, gpsBtn]);
  });
}
