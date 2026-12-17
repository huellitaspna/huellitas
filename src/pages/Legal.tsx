import { Link, useLocation } from 'react-router-dom';
import { SiteFooter, SiteHeader } from '../components/SiteChrome';
import { Alert } from '../components/ui';

const DRAFT = 'Borrador informativo pendiente de revisión legal. No constituye el texto definitivo (Ley 25.326 de Protección de Datos Personales, Argentina).';

export default function Legal() {
  const isPrivacy = useLocation().pathname === '/privacidad';
  return (
    <>
      <SiteHeader />
      <main className="container" style={{ maxWidth: 780, paddingTop: 40 }}>
        <Alert>{DRAFT}</Alert>
        {isPrivacy ? (
          <div className="stack" style={{ marginTop: 24 }}>
            <h1>Política de privacidad</h1>
            <h2>Qué datos guardamos</h2>
            <p>Tu correo y contraseña (la contraseña se almacena cifrada y nunca la vemos), tu nombre, tus teléfonos de contacto, y los datos y fotos de tus animales, incluida la información de salud que decidas cargar.</p>
            <h2>Qué ve quien escanea el QR</h2>
            <p>Cualquier persona que escanee el código verá la ficha del animal: foto, nombre, características, salud y cuidados, estado, tu nombre y los teléfonos que habilites. No se muestra tu domicilio. Cargá solo lo que quieras que se conozca.</p>
            <h2>Ubicación</h2>
            <p>Quien encuentre al animal puede, si quiere, compartir su ubicación. Solo se envía si la persona lo autoriza expresamente y una única vez; no hay seguimiento continuo.</p>
            <h2>Sin directorios</h2>
            <p>No existe un buscador ni un listado público de mascotas y las fichas no son indexadas por buscadores.</p>
            <h2>Tus derechos</h2>
            <p>Podés acceder, corregir y eliminar tus datos y los de tus animales desde tu panel. Al eliminar un animal se borran definitivamente su ficha, sus fotos y su código QR.</p>
          </div>
        ) : (
          <div className="stack" style={{ marginTop: 24 }}>
            <h1>Términos de uso</h1>
            <p>Huellitas es un servicio gratuito de identificación de animales mediante códigos QR y contacto con su responsable.</p>
            <h2>Tu responsabilidad</h2>
            <p>Sos responsable de que los datos que cargues sean verdaderos y estén actualizados, y de mantener segura tu contraseña. El código QR es un identificador de acceso público: no lo uses como contraseña.</p>
            <h2>Alcance del servicio</h2>
            <p>El servicio facilita la identificación y el contacto, pero no garantiza la recuperación de un animal. No incluye adopciones, mensajería interna ni gestión de devoluciones.</p>
            <h2>Uso adecuado</h2>
            <p>No está permitido cargar datos de terceros sin su consentimiento ni usar el servicio para fines ilícitos. Podemos suspender cuentas o códigos QR comprometidos o que incumplan estos términos.</p>
          </div>
        )}
        <p style={{ marginTop: 32 }}><Link to="/">← Volver al inicio</Link></p>
      </main>
      <SiteFooter />
    </>
  );
}
