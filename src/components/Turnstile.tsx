import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (id?: string) => void;
      remove: (id?: string) => void;
    };
  }
}

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

function loadScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.turnstile) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    const s = existing ?? Object.assign(document.createElement('script'), { src: SCRIPT_SRC, async: true });
    s.addEventListener('load', () => resolve());
    s.addEventListener('error', () => reject(new Error('No se pudo cargar la verificación.')));
    if (!existing) document.head.appendChild(s);
  });
}

/**
 * Captcha de Cloudflare Turnstile. Si no hay VITE_TURNSTILE_SITE_KEY (desarrollo),
 * no se muestra y el token queda undefined. Debe coincidir con el CAPTCHA activado en Supabase Auth.
 */
export function useCaptcha() {
  const [token, setToken] = useState<string | undefined>();
  const [version, setVersion] = useState(0);
  return {
    enabled: Boolean(SITE_KEY),
    token,
    setToken,
    version,
    reset: () => { setToken(undefined); setVersion((v) => v + 1); },
  };
}

export function Turnstile({ onToken, version }: { onToken: (t: string | undefined) => void; version: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!SITE_KEY || !ref.current) return;
    let widgetId: string | undefined;
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !ref.current || !window.turnstile) return;
        widgetId = window.turnstile.render(ref.current, {
          sitekey: SITE_KEY,
          language: 'es',
          callback: (t: string) => onToken(t),
          'expired-callback': () => onToken(undefined),
          'error-callback': () => onToken(undefined),
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [version, onToken]);

  if (!SITE_KEY) return null;
  return (
    <div>
      <div ref={ref} />
      {failed && <p className="field-error" role="alert">No pudimos cargar la verificación de seguridad. Recargá la página.</p>}
    </div>
  );
}
