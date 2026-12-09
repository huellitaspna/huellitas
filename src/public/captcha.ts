const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

type TurnstileApi = { render: (el: HTMLElement, o: Record<string, unknown>) => string; reset: (id?: string) => void };
const api = () => (window as unknown as { turnstile?: TurnstileApi }).turnstile;

/** Captcha de Turnstile solo si hay clave configurada; el script se carga recién cuando se abre el panel de ubicación. */
export function makeCaptcha() {
  if (!SITE_KEY) return undefined;
  let token: string | undefined;
  let id: string | undefined;
  return {
    mount(el: HTMLElement) {
      const render = () => { if (!id && api()) id = api()!.render(el, { sitekey: SITE_KEY, language: 'es', callback: (t: string) => { token = t; }, 'expired-callback': () => { token = undefined; }, 'error-callback': () => { token = undefined; } }); };
      if (api()) return render();
      const s = document.createElement('script');
      s.src = SRC; s.async = true; s.addEventListener('load', render);
      document.head.appendChild(s);
    },
    token: () => token,
    reset() { token = undefined; if (id && api()) api()!.reset(id); },
  };
}
