import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import { AdCard } from '../components/AdCard';
import { PlaceSearch, type PlaceFilter } from '../components/PlaceSearch';
import { Alert, Button } from '../components/ui';
import { DirectoryError, getFacets, search, type DirectoryAd, type Facets } from '../lib/directoryApi';
import { GUIDE_NAME, advertiseLink } from '../lib/directoryData';
import styles from './Directory.module.css';

const PAGE = 20;

function placeLabel(province: string | null, city: string | null, postal: string | null): string {
  if (postal) return `CP ${postal}`;
  if (city) return province ? `${city} (${province})` : city;
  return province ?? '';
}

export default function Directory() {
  const [params, setParams] = useSearchParams();
  const province = params.get('provincia');
  const city = params.get('ciudad');
  const postal = params.get('cp');
  const category = params.get('categoria') ?? '';
  const hasPlace = Boolean(province || city || postal);

  const seed = useRef(Math.random().toString(36).slice(2, 10)); // el orden rota en cada visita
  const [facets, setFacets] = useState<Facets | null>(null);
  const [items, setItems] = useState<DirectoryAd[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<'rate_limited' | 'error' | null>(null);
  const req = useRef(0);

  useEffect(() => { getFacets().then(setFacets).catch(() => {}); }, []);

  useEffect(() => {
    const mine = ++req.current;
    setLoading(true); setError(null);
    search({ province, city, postal, category: category || null, seed: seed.current, limit: PAGE, offset: 0 })
      .then((r) => { if (mine === req.current) { setItems(r.items); setTotal(r.total); } })
      .catch((e) => { if (mine === req.current) { setItems([]); setTotal(0); setError(e instanceof DirectoryError ? e.kind : 'error'); } })
      .finally(() => { if (mine === req.current) setLoading(false); });
  }, [province, city, postal, category]);

  async function loadMore() {
    const mine = req.current;
    setMore(true);
    try {
      const r = await search({ province, city, postal, category: category || null, seed: seed.current, limit: PAGE, offset: items.length });
      if (mine === req.current) { setItems((cur) => [...cur, ...r.items]); setTotal(r.total); }
    } catch (e) { setError(e instanceof DirectoryError ? e.kind : 'error'); }
    finally { setMore(false); }
  }

  function update(next: Record<string, string | null>) {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) { if (v) p.set(k, v); else p.delete(k); }
    setParams(p, { replace: true });
  }
  const setPlace = (pl: PlaceFilter | null) => update({ provincia: pl?.province ?? null, ciudad: pl?.city ?? null, cp: pl?.postal ?? null });

  const local = items.filter((a) => a.local !== false || !hasPlace);
  const nationwide = hasPlace ? items.filter((a) => a.local === false) : [];
  const contact = advertiseLink();
  const catName = facets?.categories.find((c) => c.slug === category)?.name;

  return (
    <>
      <SiteHeader />
      <main className={`container ${styles.page}`}>
        <header className={styles.hero}>
          <h1>{GUIDE_NAME}</h1>
          <p>Encontrá en tu ciudad dónde grabar la chapita de tu mascota, comprar su alimento y otros servicios para animales.</p>
        </header>

        <section className={`card ${styles.filters}`} aria-label="Filtros">
          <div className={styles.filterTop}>
            <div className={styles.search}><PlaceSearch onPick={setPlace} /></div>
            <div role="status" aria-live="polite" className={styles.count}>
              {loading ? 'Buscando…' : error ? '' : `${total} ${total === 1 ? 'resultado' : 'resultados'}${catName ? ` en «${catName}»` : ''}${hasPlace ? ` para ${placeLabel(province, city, postal)}` : ''}`}
            </div>
          </div>
          {hasPlace && (
            <div className="row" style={{ gap: 8 }}>
              <span className="chip" data-testid="place-chip">{placeLabel(province, city, postal)}</span>
              <Button variant="ghost" small onClick={() => setPlace(null)} aria-label="Quitar el lugar elegido">Quitar ✕</Button>
            </div>
          )}
          <div className={styles.groups}>
            {!hasPlace && facets && facets.provinces.length > 0 && (
              <div>
                <span className="field-label">Provincias con avisos</span>
                <div className={styles.chips}>
                  {facets.provinces.map((p) => (
                    <button key={p.name} type="button" className={styles.chipBtn} onClick={() => setPlace({ province: p.name, city: null, postal: null, label: p.name })}>{p.name} <span className="muted">({p.count})</span></button>
                  ))}
                </div>
              </div>
            )}
            {facets && (
              <div>
                <span className="field-label">Tipo de comercio o servicio</span>
                <div className={styles.chips}>
                  <button type="button" className={styles.chipBtn} aria-pressed={!category} onClick={() => update({ categoria: null })}>Todos</button>
                  {facets.categories.filter((c) => c.count > 0 || c.slug === category).map((c) => (
                    <button key={c.slug} type="button" className={styles.chipBtn} aria-pressed={category === c.slug} onClick={() => update({ categoria: c.slug })}>{c.name}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {error === 'rate_limited' && <Alert kind="error">Hiciste muchas consultas seguidas. Esperá un minuto y probá de nuevo.</Alert>}
        {error === 'error' && <Alert kind="error">No pudimos cargar los servicios. Revisá tu conexión e intentá de nuevo.</Alert>}

        {!loading && !error && total === 0 && (
          <div className={`card ${styles.empty}`}>
            <h2 style={{ margin: 0 }}>Todavía no hay avisos {hasPlace ? `para ${placeLabel(province, city, postal)}` : 'en esta categoría'}</h2>
            <p className="muted" style={{ margin: 0 }}>Probá con otra ciudad, otra categoría o mirá todo el país.</p>
            <div><Button variant="secondary" onClick={() => update({ provincia: null, ciudad: null, cp: null, categoria: null })}>Ver todos los avisos</Button></div>
          </div>
        )}

        <div className={styles.list}>{local.map((a) => <AdCard key={a.id} ad={a} />)}</div>
        {nationwide.length > 0 && (
          <section aria-labelledby="nation-title">
            <h2 id="nation-title" className={styles.sub}>Envían a todo el país</h2>
            <div className={styles.list}>{nationwide.map((a) => <AdCard key={a.id} ad={a} />)}</div>
          </section>
        )}
        {items.length < total && <div style={{ textAlign: 'center' }}><Button variant="secondary" onClick={loadMore} loading={more}>Mostrar más</Button></div>}

        <aside className={styles.note} aria-label="Aviso sobre la publicidad">
          <p><strong>Publicidad.</strong> Los avisos son contenido pagado por cada emprendimiento. Huellitas no los recomienda ni se responsabiliza por sus productos, precios o servicios: consultá directamente con cada comercio.</p>
          {contact && <p>¿Tenés un emprendimiento relacionado con animales? <a href={contact.href} target="_blank" rel="noopener noreferrer">Escribinos por {contact.label === 'WhatsApp' ? 'WhatsApp' : contact.label}</a> y publicá tu aviso.</p>}
        </aside>
      </main>
      <SiteFooter />
    </>
  );
}
