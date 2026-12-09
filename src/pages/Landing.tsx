import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import { LinkButton } from '../components/ui';
import { ChatIcon, HeartIcon, IdIcon, PawIcon, PhoneIcon, QrIcon, ShieldIcon } from '../components/Icons';
import styles from './Landing.module.css';

const ANCHORS = [
  { id: 'como-funciona', label: 'Cómo funciona' },
  { id: 'beneficios', label: 'Beneficios' },
  { id: 'preguntas', label: 'Preguntas frecuentes' },
];

const STEPS = [
  { icon: <IdIcon size={28} />, title: '1. Registrá su ficha', text: 'Completá su nombre y especie, y sumá una foto si querés. Durante el alta elegís qué teléfonos se muestran; después podés agregar datos de salud y cuidados.' },
  { icon: <QrIcon size={28} />, title: '2. Obtené su QR', text: 'Al terminar el alta, el QR aparece en su ficha. Descargalo en PNG o SVG e imprimilo, o llevalo a grabar en una chapita, medalla o colgante.' },
  { icon: <PhoneIcon size={28} />, title: '3. Facilitá el contacto', text: 'Quien lo encuentre escanea el código con la cámara del celular, sin instalar nada, y te llama o te escribe por WhatsApp.' },
];

const BENEFITS = [
  { icon: <HeartIcon size={26} />, title: 'Ficha médica visible', text: 'Alergias, medicación y cuidados especiales a la vista de quien lo asista.' },
  { icon: <ChatIcon size={26} />, title: 'Contacto instantáneo', text: 'Botones directos de llamada y WhatsApp, sin intermediarios ni mensajería interna.' },
  { icon: <ShieldIcon size={26} />, title: 'Privacidad protegida', text: 'No hay directorios ni buscadores de mascotas. Tu domicilio nunca se muestra.' },
];

const SPECIES = ['Perros', 'Gatos', 'Aves', 'Pequeños mamíferos', 'Reptiles', 'Animales de granja'];

const FAQ = [
  { q: '¿Es realmente gratis?', a: 'Sí. Registrar mascotas, generar sus códigos QR y usar todas las funciones esenciales es gratuito, sin suscripciones.' },
  { q: '¿Quien encuentra al animal necesita instalar una app o registrarse?', a: 'No. Alcanza con escanear el QR con la cámara de cualquier celular. La ficha se abre directamente en el navegador.' },
  { q: '¿Qué información se ve al escanear el QR?', a: 'La foto, el nombre, las características, los datos de salud y cuidados que hayas cargado, el estado actual y los teléfonos que elijas mostrar. Tené presente que cualquier persona que escanee el código verá esa información, por eso cargá solo lo que quieras que se conozca.' },
  { q: '¿Se muestra mi dirección?', a: 'Nunca. No pedimos ni mostramos tu domicilio. Solo se muestran tu nombre y los teléfonos que habilites.' },
  { q: '¿Cómo obtengo la chapita?', a: 'Desde tu panel descargás el QR de cada mascota en PNG o SVG, en el tamaño que necesites, y lo imprimís o lo llevás a una casa de grabado para chapitas y colgantes.' },
  { q: '¿Qué pasa si pierdo la chapita o alguien copia el código?', a: 'Podés suspender el QR y generar uno nuevo sin perder la ficha ni sus datos. El código anterior deja de funcionar.' },
  { q: '¿Para qué animales sirve?', a: 'Para cualquier animal doméstico: perros, gatos, aves, conejos, reptiles, caballos y más. La ficha de salud se adapta a la especie.' },
];

export default function Landing() {
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });

  return (
    <>
      <SiteHeader anchors={ANCHORS} onAnchor={scrollTo} />
      <main>
        <section className={styles.hero}>
          <div className={`container ${styles.heroInner}`}>
            <div className={styles.heroText}>
              <h1>Una huella.<br />Una forma de volver a casa.</h1>
              <p className={styles.lead}>Identificá a tu compañero con un código QR inteligente y facilitá su regreso si alguna vez se pierde. Para perros, gatos, aves y animales de hogar o de campo.</p>
              <div className="row">
                <LinkButton to="/registro" className={styles.big}>Crear identificación gratis</LinkButton>
                <button type="button" className={`btn btn-secondary ${styles.big}`} onClick={() => scrollTo('como-funciona')}>Ver cómo funciona →</button>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <span className="chip">Sin suscripción</span><span className="chip">Sin instalar apps</span><span className="chip">100% gratis</span>
              </div>
            </div>
            <div className={styles.collage} aria-hidden="true">
              <div className={`${styles.tile} ${styles.tMain}`}><PawIcon size={96} /><span>Tu mascota</span></div>
              <div className={`${styles.tile} ${styles.tA}`}><PawIcon size={44} /></div>
              <div className={`${styles.tile} ${styles.tB}`}><PawIcon size={40} /></div>
              <div className={`${styles.tile} ${styles.tC}`}><PawIcon size={40} /></div>
              <div className={`chip ${styles.floatChip}`}>Sin suscripción · 100% gratis</div>
              <div className={`card ${styles.scanCard}`}><span className={styles.miniIcon}><QrIcon size={20} /></span><div><strong>Código QR único</strong><div className="muted">uno por cada animal</div></div></div>
            </div>
          </div>
        </section>

        <section id="como-funciona" className={`container ${styles.section}`}>
          <span className={styles.eyebrow}>Cómo funciona</span>
          <h2>Simple para vos. Fácil para quien lo encuentre.</h2>
          <p className="muted">Tres pasos para proteger a cualquier animal, sin complicaciones.</p>
          <div className={styles.cards}>
            {STEPS.map((s) => (
              <article key={s.title} className="card">
                <div className={styles.icon}>{s.icon}</div>
                <h3>{s.title}</h3>
                <p className="muted">{s.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="beneficios" className={`container ${styles.section}`}>
          <span className={styles.eyebrow}>Beneficios</span>
          <h2>Información vital, al alcance de un escaneo.</h2>
          <ul className={styles.species} aria-label="Especies">
            {SPECIES.map((s) => <li key={s} className="chip">{s}</li>)}
          </ul>
          <div className={styles.cards}>
            {BENEFITS.map((b) => (
              <article key={b.title} className={`card ${styles.benefit}`}>
                <div className={`${styles.icon} ${styles.iconWhite}`}>{b.icon}</div>
                <h3>{b.title}</h3>
                <p className="muted">{b.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="preguntas" className={`container ${styles.section}`}>
          <span className={styles.eyebrow}>Preguntas frecuentes</span>
          <h2>Lo que más nos preguntan</h2>
          <div className={styles.faq}>
            {FAQ.map((f) => (
              <details key={f.q} className="card">
                <summary>{f.q}</summary>
                <p className="muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="container" style={{ marginTop: 56 }}>
          <div className={styles.cta}>
            <div>
              <div className={styles.ctaTitle}>Preparé hoy su identificación.</div>
              <div>Crear su ficha es gratis y lleva solo unos minutos.</div>
            </div>
            <LinkButton to="/registro" className={styles.ctaBtn}>Crear identificación gratis</LinkButton>
          </div>
        </section>
      </main>
      <SiteFooter onAnchor={scrollTo} />
    </>
  );
}
