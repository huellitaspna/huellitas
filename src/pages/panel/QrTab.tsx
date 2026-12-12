import { useState } from 'react';
import { countScansSince, getActiveQr, replaceQr } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { humanizeError } from '../../lib/errors';
import { buildQrUrl, downloadDataUrl, downloadSvg, isProvisionalBase, publicBaseUrl, qrPngDataUrl, qrSvg, safeFilename, svgToDataUri } from '../../lib/qr';
import { Alert, Button, PageLoader, SelectField } from '../../components/ui';
import type { Animal } from '../../types';
import styles from './Panel.module.css';

const PNG_SIZES = [512, 1024, 2048];
const PRINT_SIZES = [2.5, 3, 4, 5];
const COPIES = [1, 6, 12];

export function QrTab({ animal, justCreated = false }: { animal: Animal; justCreated?: boolean }) {
  const qr = useLoad(() => getActiveQr(animal.id), [animal.id]);
  const scans = useLoad(() => countScansSince(animal.id, new Date(Date.now() - 30 * 864e5).toISOString()), [animal.id]);
  const [pngSize, setPngSize] = useState(1024);
  const [printSize, setPrintSize] = useState(3);
  const [copies, setCopies] = useState(1);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const base = publicBaseUrl();
  const code = qr.data?.public_code;
  const url = code ? buildQrUrl(code, base) : null;
  const svgState = useLoad(async () => (url ? qrSvg(url) : null), [url]);

  if ((qr.loading && !qr.data) || (url && svgState.loading && !svgState.data)) return <PageLoader />;
  if (qr.error) return <Alert kind="error">{humanizeError(qr.error)}</Alert>;

  const svg = svgState.data;
  const img = svg ? svgToDataUri(svg) : null;
  const file = safeFilename(animal.name);

  async function renew() {
    setBusy(true);
    setMsg(null);
    try {
      await replaceQr(animal.id, 'reemplazado por el responsable');
      setConfirming(false);
      setMsg({ kind: 'success', text: 'Listo: generamos un código nuevo. Descargalo e imprimilo; el anterior ya no funciona.' });
      qr.reload();
    } catch (e) { setMsg({ kind: 'error', text: humanizeError(e) }); }
    finally { setBusy(false); }
  }

  async function downloadPng() {
    if (!url) return;
    setBusy(true);
    try { downloadDataUrl(await qrPngDataUrl(url, pngSize), `${file}-${pngSize}px.png`); }
    catch { setMsg({ kind: 'error', text: 'No pudimos generar la imagen. Probá de nuevo.' }); }
    finally { setBusy(false); }
  }

  if (!url || !img || !svg)
    return (
      <div className="stack">
        <Alert kind="error">Este animal no tiene un código QR activo (puede haber sido suspendido). Generá uno nuevo para volver a usarlo.</Alert>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <div><Button onClick={renew} loading={busy}>Generar código QR nuevo</Button></div>
      </div>
    );

  return (
    <div className="stack" style={{ gap: 24 }}>
      {isProvisionalBase(base) && (
        <Alert kind="error">Este código apunta a una dirección provisoria ({new URL(base).host}). <strong>No lo imprimas ni lo grabes todavía:</strong> cuando definas el dominio definitivo, deberás reimprimirlo.</Alert>
      )}
      {justCreated && (
        <Alert kind="success">
          ¡Listo, la ficha de {animal.name} ya tiene su QR! Escanealo con tu cámara para comprobar que abre la ficha antes de imprimirlo o llevarlo a grabar.
        </Alert>
      )}
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

      <div className={styles.qrBox}>
        <img src={img} alt={`Código QR de ${animal.name}`} width={220} height={220} className={styles.qrImg} />
        <div className="stack" style={{ gap: 10 }}>
          <p style={{ margin: 0 }}>Al escanearlo se abre la ficha de <strong>{animal.name}</strong>, sin instalar nada.</p>
          <p className="muted" style={{ margin: 0, fontSize: 14, wordBreak: 'break-all' }}>Dirección: {base}/a/#…</p>
          {scans.data != null && <p className="muted" style={{ margin: 0, fontSize: 14 }}>Escaneos en los últimos 30 días: <strong>{scans.data}</strong></p>}
        </div>
      </div>

      <section className="stack" aria-labelledby="dl-title">
        <h3 id="dl-title" style={{ margin: 0 }}>Descargar</h3>
        <div className="form-grid" style={{ alignItems: 'end' }}>
          <SelectField label="Tamaño de la imagen PNG" value={pngSize} onChange={(e) => setPngSize(Number(e.target.value))}>
            {PNG_SIZES.map((s) => <option key={s} value={s}>{s} × {s} px</option>)}
          </SelectField>
          <div className="row">
            <Button onClick={downloadPng} loading={busy}>Descargar PNG</Button>
            <Button variant="secondary" onClick={() => downloadSvg(svg, `${file}.svg`)}>Descargar SVG</Button>
          </div>
        </div>
        <p className="field-hint" style={{ margin: 0 }}>El SVG es vectorial: es el formato ideal para enviar a grabar o imprimir en cualquier tamaño.</p>
        <p className="field-hint" style={{ margin: 0 }}>¿Dónde lo mando a grabar? <a href="#/guia?categoria=chapitas">Mirá la guía de servicios</a>.</p>
      </section>

      <section className="stack" aria-labelledby="pr-title">
        <h3 id="pr-title" style={{ margin: 0 }}>Imprimir</h3>
        <div className="form-grid" style={{ alignItems: 'end' }}>
          <SelectField label="Tamaño (incluye el margen blanco)" value={printSize} onChange={(e) => setPrintSize(Number(e.target.value))}>
            {PRINT_SIZES.map((s) => <option key={s} value={s}>{String(s).replace('.', ',')} cm</option>)}
          </SelectField>
          <SelectField label="Copias por hoja" value={copies} onChange={(e) => setCopies(Number(e.target.value))}>
            {COPIES.map((c) => <option key={c} value={c}>{c === 1 ? 'Una' : `${c} copias`}</option>)}
          </SelectField>
        </div>
        <div><Button variant="secondary" onClick={() => window.print()}>Imprimir</Button></div>
        <p className="field-hint" style={{ margin: 0 }}>Imprimilo en escala 100% (sin "ajustar a la página"). Si lo grabás en una chapita, probá escanearlo antes de colocarlo.</p>
      </section>
      <div className="print-area" style={{ ['--qr-size' as string]: `${printSize}cm` }} aria-hidden="true">
        {Array.from({ length: copies }, (_, i) => <figure key={i} className="print-item"><img src={img} alt="" /></figure>)}
      </div>

      <section className="stack" aria-labelledby="rep-title">
        <h3 id="rep-title" style={{ margin: 0 }}>Reemplazar el código</h3>
        <p className="muted" style={{ margin: 0 }}>Si perdiste la chapita o creés que alguien copió el código, podés generar uno nuevo. La ficha y sus datos se conservan, pero el código anterior deja de funcionar.</p>
        {!confirming ? (
          <div><Button variant="danger" onClick={() => setConfirming(true)}>Reemplazar código QR</Button></div>
        ) : (
          <div className={styles.confirm} role="alertdialog" aria-labelledby="rep-confirm">
            <strong id="rep-confirm">¿Reemplazar el código de {animal.name}?</strong>
            <span>Las chapitas ya impresas con el código actual dejarán de abrir la ficha y tendrás que imprimir el nuevo.</span>
            <div className="row">
              <Button variant="danger-solid" onClick={renew} loading={busy}>Sí, reemplazar</Button>
              <Button variant="secondary" onClick={() => setConfirming(false)} disabled={busy}>Cancelar</Button>
            </div>
          </div>
        )}
        <p className="field-hint" style={{ margin: 0 }}>Recordá: el código QR es público. Sirve para abrir la ficha, no es una contraseña ni da permisos para modificarla.</p>
      </section>
    </div>
  );
}
