import { PawIcon, PhoneIcon, ChatIcon, PinIcon } from './Icons';
import type { DirectoryAd } from '../lib/directoryApi';
import { mapsUrl } from '../lib/maps';
import styles from './AdCard.module.css';

/** Tarjeta de aviso. Todo texto entra por React (escapado); el sitio web solo se abre si es https. */
export function AdCard({ ad }: { ad: DirectoryAd }) {
  const waText = encodeURIComponent('Hola, vi tu aviso en Huellitas.');
  const safeWebsite = ad.website && /^https:\/\/\S+$/.test(ad.website) ? ad.website : null;
  return (
    <article className={`card ${styles.card}`} aria-label={ad.name}>
      <div className={styles.head}>
        {ad.logo_url
          ? <img className={styles.logo} src={ad.logo_url} alt={`Logo de ${ad.name}`} loading="lazy" width={56} height={56} />
          : <span className={styles.logoEmpty} aria-hidden="true"><PawIcon size={26} /></span>}
        <div className={styles.titles}>
          <div className={styles.tags}>
            <span className={styles.cat}>{ad.category_name}</span>
            <span className={styles.ad}>Publicidad</span>
            {ad.ships_nationwide && <span className={styles.nation}>Envía a todo el país</span>}
          </div>
          <h3 className={styles.name}>{ad.name}</h3>
        </div>
      </div>
      {ad.description && <p className={styles.desc}>{ad.description}</p>}
      {ad.services && <p className={styles.services}><strong>Servicios:</strong> {ad.services}</p>}
      <p className={styles.addr}><PinIcon size={16} aria-hidden="true" /> {ad.address}, {ad.city}, {ad.province} · CP {ad.postal_code}</p>
      <div className={styles.actions}>
        <a className="btn btn-primary btn-sm" href={`tel:${ad.phone}`}><PhoneIcon size={18} /> Llamar</a>
        {ad.whatsapp && <a className="btn btn-dark btn-sm" href={`https://wa.me/${ad.phone.replace(/^\+/, '')}?text=${waText}`} target="_blank" rel="noopener noreferrer"><ChatIcon size={18} /> WhatsApp</a>}
        <a className="btn btn-secondary btn-sm" href={mapsUrl(ad)} target="_blank" rel="noopener noreferrer"><PinIcon size={18} /> Ver en el mapa</a>
        {safeWebsite && <a className="btn btn-ghost btn-sm" href={safeWebsite} target="_blank" rel="noopener noreferrer nofollow sponsored">Sitio web</a>}
      </div>
    </article>
  );
}
