import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adLogoUrl, deleteAd, listAds, removeAdLogo, saveAd, uploadAdLogo, type AdState } from '../../lib/adminApi';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { fmtDate } from '../../lib/format';
import { AD_CATEGORIES, GUIDE_NAME, PROVINCES } from '../../lib/directoryData';
import { adToForm, adToPayload, emptyAdForm, formToPayload, renewedUntil, validateAdForm, type AdErrors, type AdFormValues, type AdminAd } from '../../lib/adForm';
import { Alert, Button, CheckField, PageLoader, SelectField, TextArea, TextField } from '../../components/ui';
import { PAGE_SIZE, Pager } from './parts';
import styles from './Admin.module.css';

const STATE_LABEL = { live: 'VIGENTE', expiring: 'POR VENCER', expired: 'VENCIDO', paused: 'PAUSADO' } as const;
const STATE_BADGE = { live: 'badge-active', expiring: 'badge-found', expired: 'badge-lost', paused: 'badge-deceased' } as const;

function AdForm({ id, ad, onDone, onCancel }: { id: string; ad: AdminAd | null; onDone: (msg: string) => void; onCancel: () => void }) {
  const [v, setV] = useState<AdFormValues>(ad ? adToForm(ad) : emptyAdForm());
  const [errors, setErrors] = useState<AdErrors>({});
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof AdFormValues>(k: K) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setV((s) => ({ ...s, [k]: (e.target as HTMLInputElement).type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }) as AdFormValues);

  async function submit() {
    const errs = validateAdForm(v);
    setErrors(errs);
    if (Object.keys(errs).length) return setError('Revisá los campos marcados.');
    setBusy(true); setError(null);
    let uploaded: string | null = null;
    try {
      let logoPath = removeLogo ? null : ad?.logo_path ?? null;
      if (logoFile) { uploaded = await uploadAdLogo(id, logoFile); logoPath = uploaded; }
      try { await saveAd(id, formToPayload(v, logoPath)); }
      catch (e) { if (uploaded) await removeAdLogo(uploaded).catch(() => {}); throw e; }
      if (ad?.logo_path && ad.logo_path !== logoPath) await removeAdLogo(ad.logo_path).catch(() => {});
      onDone(ad ? 'Aviso actualizado.' : 'Aviso creado.');
    } catch (e) {
      setError(e instanceof Error && !('code' in e) && !e.message.includes('_') ? e.message : humanizeError(e));
    } finally { setBusy(false); }
  }

  const logoShown = !removeLogo && ad?.logo_path ? adLogoUrl(ad.logo_path) : null;
  return (
    <section className="card stack" aria-label={ad ? 'Editar aviso' : 'Nuevo aviso'} style={{ marginBottom: 20 }}>
      <h2 style={{ margin: 0, fontSize: 20 }}>{ad ? `Editar: ${ad.business_name}` : 'Nuevo aviso'}</h2>
      {error && <Alert kind="error">{error}</Alert>}
      <div className="form-grid">
        <TextField label="Nombre del emprendimiento" value={v.business_name} onChange={set('business_name')} error={errors.business_name} maxLength={80} required />
        <SelectField label="Categoría" value={v.category} onChange={set('category')} error={errors.category}>
          {AD_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </SelectField>
        <TextArea label="Descripción (opcional)" className="full" value={v.description} onChange={set('description')} error={errors.description} maxLength={300} rows={2} />
        <TextField label="Servicios (opcional)" className="full" value={v.services} onChange={set('services')} error={errors.services} maxLength={200} hint="Ej.: Chapitas, medallas, llaveros" />
        <TextField label="Dirección" value={v.address} onChange={set('address')} error={errors.address} maxLength={120} required />
        <TextField label="Ciudad" value={v.city} onChange={set('city')} error={errors.city} maxLength={80} required />
        <SelectField label="Provincia" value={v.province} onChange={set('province')} error={errors.province} required>
          <option value="">Elegí una…</option>{PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
        </SelectField>
        <TextField label="Código postal (4 números)" inputMode="numeric" value={v.postal_code} onChange={set('postal_code')} error={errors.postal_code} maxLength={4} required />
        <TextField label="Teléfono" type="tel" value={v.phone} onChange={set('phone')} error={errors.phone} hint="Con código de país, ej. +54 341 555 1234" required />
        <div style={{ alignSelf: 'center' }}><CheckField checked={v.whatsapp} onChange={set('whatsapp')} label="Este número tiene WhatsApp" /></div>
        <TextField label="Sitio web (opcional)" value={v.website} onChange={set('website')} error={errors.website} hint="Debe empezar con https://" />
        <TextField label="Coordenadas (opcional)" value={v.coordinates} onChange={set('coordinates')} error={errors.coordinates}
          hint="Para marcar el punto exacto en el mapa: en Google Maps, clic derecho sobre el lugar y copiá los números. Si lo dejás vacío se busca por dirección." />
        <div style={{ alignSelf: 'center' }}><CheckField checked={v.ships_nationwide} onChange={set('ships_nationwide')} label="Envía a todo el país" hint="Aparece al final de los resultados de cualquier lugar." /></div>
      </div>

      <fieldset style={{ border: '1px solid var(--border)', borderRadius: 14, padding: 16 }} className="stack">
        <legend style={{ fontWeight: 800, padding: '0 8px' }}>Logo (opcional)</legend>
        <div className="row">
          {logoShown && <img src={logoShown} alt="Logo actual" width={56} height={56} style={{ borderRadius: 12, objectFit: 'cover' }} />}
          {logoFile && <span className="muted">Nuevo: {logoFile.name}</span>}
          <input ref={fileRef} type="file" accept="image/*" hidden aria-label="Elegir logo" onChange={(e) => { setLogoFile(e.target.files?.[0] ?? null); setRemoveLogo(false); }} />
          <Button variant="secondary" small onClick={() => fileRef.current?.click()}>{ad?.logo_path || logoFile ? 'Cambiar logo' : 'Subir logo'}</Button>
          {(ad?.logo_path || logoFile) && !removeLogo && <Button variant="danger" small onClick={() => { setRemoveLogo(true); setLogoFile(null); }}>Quitar logo</Button>}
          {removeLogo && <span className="muted">Se quitará al guardar.</span>}
        </div>
      </fieldset>

      <fieldset style={{ border: '1px solid var(--border)', borderRadius: 14, padding: 16 }} className="stack">
        <legend style={{ fontWeight: 800, padding: '0 8px' }}>Cobro y vigencia</legend>
        <div className="form-grid">
          <TextField label="Vigente hasta" type="date" value={v.valid_until} onChange={set('valid_until')} error={errors.valid_until} required
            hint="Pasada esta fecha (incluida), el aviso deja de mostrarse solo." />
          <div className="row" style={{ alignItems: 'end' }} role="group" aria-label="Renovar la vigencia">
            {[1, 3, 12].map((m) => (
              <Button key={m} variant="secondary" small onClick={() => setV((s) => ({ ...s, valid_until: renewedUntil(s.valid_until || '1970-01-01', m) }))}>+{m} {m === 1 ? 'mes' : 'meses'}</Button>
            ))}
          </div>
        </div>
        <CheckField checked={v.active} onChange={set('active')} label="Aviso activo" hint="Desmarcalo para pausarlo sin perder los datos." />
        <TextArea label="Nota interna (solo la ves vos)" value={v.admin_note} onChange={set('admin_note')} error={errors.admin_note} maxLength={500} rows={2} hint="Ej.: pagó por transferencia el 05/12. Nunca se publica." />
      </fieldset>

      <div className="row">
        <Button onClick={submit} loading={busy}>{ad ? 'Guardar cambios' : 'Crear aviso'}</Button>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancelar</Button>
      </div>
    </section>
  );
}

export default function AdminDirectory() {
  const [params, setParams] = useSearchParams();
  const state = (params.get('estado') ?? '') as AdState | '';
  const [category, setCategory] = useState('');
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const { data, error, loading, reload } = useLoad(() => listAds(state, category, search, PAGE_SIZE, offset), [state, category, search, offset]);
  const [form, setForm] = useState<{ id: string; ad: AdminAd | null } | null>(null);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  async function act(fn: () => Promise<unknown>, ok: string) {
    setMsg(null);
    try { await fn(); setMsg({ kind: 'success', text: ok }); setConfirmDel(null); reload(); }
    catch (e) { setMsg({ kind: 'error', text: humanizeError(e) }); }
  }
  async function remove(a: AdminAd) {
    await act(async () => { const logo = await deleteAd(a.id); if (logo) await removeAdLogo(logo).catch(() => {}); }, 'Aviso eliminado.');
  }

  const rows = data ?? [];
  return (
    <>
      <div className={styles.head}>
        <h1>{GUIDE_NAME}</h1>
        {!form && <Button onClick={() => { setMsg(null); setForm({ id: crypto.randomUUID(), ad: null }); }}>+ Nuevo aviso</Button>}
      </div>
      <Alert>Los avisos solo se ven mientras estén activos y dentro de su fecha de vigencia. Al vencer dejan de mostrarse solos. Podés renovar con un clic cuando te transfieran.</Alert>

      {form && <div style={{ marginTop: 16 }}><AdForm key={form.id} id={form.id} ad={form.ad} onCancel={() => setForm(null)} onDone={(t) => { setForm(null); setMsg({ kind: 'success', text: t }); reload(); }} /></div>}

      <form className={styles.filters} style={{ marginTop: 16 }} role="search" onSubmit={(e) => { e.preventDefault(); setOffset(0); setSearch(term); }}>
        <SelectField label="Estado" value={state} onChange={(e) => { const p = new URLSearchParams(params); if (e.target.value) p.set('estado', e.target.value); else p.delete('estado'); setParams(p, { replace: true }); setOffset(0); }}>
          <option value="">Todos</option><option value="active">Vigentes</option><option value="expiring">Por vencer (7 días)</option><option value="expired">Vencidos</option><option value="paused">Pausados</option>
        </SelectField>
        <SelectField label="Categoría" value={category} onChange={(e) => { setCategory(e.target.value); setOffset(0); }}>
          <option value="">Todas</option>{AD_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </SelectField>
        <TextField label="Buscar por nombre o ciudad" value={term} onChange={(e) => setTerm(e.target.value)} />
        <Button type="submit" variant="secondary">Buscar</Button>
      </form>

      {msg && <div style={{ marginBottom: 12 }}><Alert kind={msg.kind}>{msg.text}</Alert></div>}
      {loading && !data && <PageLoader />}
      {error != null && <Alert kind="error">{humanizeError(error)}</Alert>}
      {data && (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <caption className="sr-only">Avisos de Servicios</caption>
              <thead><tr><th>Aviso</th><th>Ubicación</th><th>Vigencia</th><th>Acciones</th></tr></thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td data-label="Aviso"><strong>{a.business_name}</strong><div className="muted" style={{ fontSize: 13 }}>{a.category_name}{a.ships_nationwide ? ' · envía a todo el país' : ''}</div>{a.admin_note && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>📝 {a.admin_note}</div>}</td>
                    <td data-label="Ubicación">{a.city}, {a.province}<div className="muted" style={{ fontSize: 13 }}>CP {a.postal_code}</div></td>
                    <td data-label="Vigencia"><span className={`badge ${STATE_BADGE[a.state]}`}>{STATE_LABEL[a.state]}</span><div style={{ marginTop: 4 }}>{fmtDate(a.valid_until)}</div>
                      {a.state === 'live' || a.state === 'expiring' ? <div className="muted" style={{ fontSize: 12 }}>{a.days_left === 0 ? 'vence hoy' : `quedan ${a.days_left} d`}</div> : null}</td>
                    <td data-label="Acciones">
                      {confirmDel === a.id ? (
                        <div className="row"><span>¿Eliminar?</span><Button variant="danger-solid" small onClick={() => remove(a)}>Sí, eliminar</Button><Button variant="secondary" small onClick={() => setConfirmDel(null)}>No</Button></div>
                      ) : (
                        <div className="row" style={{ gap: 6 }}>
                          <Button variant="secondary" small onClick={() => { setMsg(null); setForm({ id: a.id, ad: a }); }}>Editar</Button>
                          <Button variant="secondary" small onClick={() => act(() => saveAd(a.id, adToPayload(a, { valid_until: renewedUntil(a.valid_until, 1) })), 'Renovado por un mes.')}>Renovar +1 mes</Button>
                          <Button variant="secondary" small onClick={() => act(() => saveAd(a.id, adToPayload(a, { active: !a.active })), a.active ? 'Aviso pausado.' : 'Aviso reactivado.')}>{a.active ? 'Pausar' : 'Reactivar'}</Button>
                          <Button variant="danger" small onClick={() => setConfirmDel(a.id)}>Eliminar</Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={4} className="muted">No hay avisos para mostrar.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pager total={rows[0]?.total_count ?? 0} offset={offset} onChange={setOffset} />
        </>
      )}
    </>
  );
}
