import { photo } from '../lib/photos';
import { CatFace, DogFace } from './illustrations';
import { QrIcon } from './Icons';
import styles from './HeroArt.module.css';

/**
 * Imagen de la portada: un perro con la chapita QR y un gato.
 * Si hay fotos en src/assets/photos (hero.* y gato.*) se usan; si no, se muestran las ilustraciones.
 */
export function HeroArt() {
  const dog = photo('hero');
  const cat = photo('gato');
  return (
    <div className={styles.art}>
      <div className={styles.main}>
        {dog
          ? <img src={dog} alt="Perro con una chapita con código QR en el collar" width={1200} height={1000} fetchPriority="high" decoding="async" />
          : <div className={styles.illus} role="img" aria-label="Ilustración de un perro con una chapita con código QR en el collar"><DogFace /></div>}
      </div>
      <div className={styles.side}>
        {cat
          ? <img src={cat} alt="Gato" width={600} height={600} loading="lazy" decoding="async" />
          : <div className={styles.illusSide} role="img" aria-label="Ilustración de un gato con una chapita"><CatFace /></div>}
      </div>
      <span className={styles.qrChip}><QrIcon size={16} /> QR universal</span>
      <div className={`card ${styles.scan}`}>
        <span className={styles.scanIcon}><QrIcon size={18} /></span>
        <div><strong>Simón · QR escaneado</strong><div className="muted">hace 2 minutos</div></div>
      </div>
    </div>
  );
}
