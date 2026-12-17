import '../styles/tokens.css';
import './public.css';
import { h } from './dom';
import { fetchProfile, getPosition, submitLocation } from './api';
import { renderProfile } from './render';
import { mountShare } from './share';
import { makeCaptcha } from './captcha';

const CODE_RE = /^[A-Za-z0-9_-]{22}$/;
const app = document.getElementById('app')!;

function show(...nodes: Node[]) { app.replaceChildren(...nodes); }

function message(title: string, text: string, retry?: () => void) {
  const box = h('main', { class: 'sheet' }, h('div', { class: 'card msg' }, h('h1', {}, title), h('p', {}, text)));
  if (retry) {
    const b = h('button', { type: 'button', class: 'btn btn-primary' }, 'Reintentar');
    b.addEventListener('click', retry);
    box.firstElementChild!.append(b);
  }
  show(box);
}

async function load() {
  const code = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (!CODE_RE.test(code)) return message('Código no válido', 'El enlace del código QR está incompleto o dañado. Probá escanearlo de nuevo.');
  show(h('p', { class: 'state' }, 'Cargando ficha…'));

  const res = await fetchProfile(code);
  if (res.kind === 'not_found') return message('Esta ficha no está disponible', 'El código no existe o dejó de estar activo. Si encontraste a un animal, probá acercándolo a un veterinario o refugio cercano.');
  if (res.kind === 'rate_limited') return message('Demasiadas consultas', 'Esperá un minuto y volvé a intentar.', load);
  if (res.kind === 'error') return message('No pudimos cargar la ficha', 'Revisá tu conexión e intentá de nuevo.', load);

  document.title = `${res.profile.name} · Huellitas`;
  const { root, shareSlot } = renderProfile(res.profile, `${location.origin}${import.meta.env.BASE_URL}`);
  show(root);
  if (shareSlot) mountShare(shareSlot, { getPosition, submit: (p) => submitLocation(code, p), captcha: makeCaptcha() });
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', () => void load());
void load();
