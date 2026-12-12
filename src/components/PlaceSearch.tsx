import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { suggest, type Suggestion } from '../lib/directoryApi';
import styles from './PlaceSearch.module.css';

export interface PlaceFilter { province: string | null; city: string | null; postal: string | null; label: string }

const toPlace = (s: Suggestion): PlaceFilter => ({ province: s.province, city: s.city, postal: s.postal, label: s.label });

/**
 * Buscador de lugar con sugerencias: mientras se escribe, ofrece solo provincias, ciudades y
 * códigos postales que ya tienen avisos. Patrón "combobox" accesible (teclado y lectores de pantalla).
 */
export function PlaceSearch({ onPick }: { onPick: (p: PlaceFilter) => void }) {
  const id = useId();
  const [text, setText] = useState('');
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const q = text.trim();
    if (q.length < 2) { setItems([]); setOpen(false); setFailed(false); return; }
    const mine = ++seq.current;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      suggest(q, ctl.signal)
        .then((r) => { if (mine === seq.current) { setItems(r); setOpen(true); setActive(-1); setFailed(false); } })
        .catch((e) => { if (mine === seq.current && (e as Error).name !== 'AbortError') { setItems([]); setFailed(true); } });
    }, 200);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [text]);

  function pick(p: PlaceFilter) { onPick(p); setText(''); setItems([]); setOpen(false); setActive(-1); }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (items.length) { setOpen(true); setActive((a) => (a + 1) % items.length); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (items.length) setActive((a) => (a <= 0 ? items.length - 1 : a - 1)); }
    else if (e.key === 'Escape') { setOpen(false); setActive(-1); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      const q = text.trim();
      if (open && active >= 0 && items[active]) return pick(toPlace(items[active]));
      if (/^[0-9]{4}$/.test(q)) return pick({ province: null, city: null, postal: q, label: `CP ${q}` });
      if (q.length >= 2) pick({ province: null, city: q, postal: null, label: q });
    }
  }

  return (
    <div className={styles.wrap}>
      <label htmlFor={id} className={styles.label}>Provincia, ciudad o código postal</label>
      <input id={id} className="input" type="search" autoComplete="off" inputMode="search" placeholder="Ej.: Rosario, Santa Fe o 2000"
        role="combobox" aria-expanded={open && items.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${id}-o${active}` : undefined}
        value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} onBlur={() => setTimeout(() => setOpen(false), 120)} onFocus={() => items.length && setOpen(true)} />
      {open && items.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className={styles.list} aria-label="Sugerencias">
          {items.map((s, i) => (
            <li key={`${s.kind}-${s.label}`} id={`${id}-o${i}`} role="option" aria-selected={i === active}
              className={`${styles.opt}${i === active ? ' ' + styles.active : ''}`}
              onMouseDown={(e) => { e.preventDefault(); pick(toPlace(s)); }}>
              <span>{s.label}</span>
              <span className={styles.meta}>{s.kind === 'province' ? 'Provincia' : s.kind === 'city' ? 'Ciudad' : 'Código postal'} · {s.count} {s.count === 1 ? 'aviso' : 'avisos'}</span>
            </li>
          ))}
        </ul>
      )}
      {failed && <p className="field-error" role="alert">No pudimos cargar las sugerencias. Podés escribir el lugar y apretar Enter.</p>}
      <p className="field-hint" id={`${id}-hint`}>Las sugerencias muestran solo lugares que ya tienen avisos.</p>
    </div>
  );
}
