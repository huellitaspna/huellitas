# Plataforma universal de identificación animal (QR)

Estado: **Etapas 1-5 completadas** más **Servicios**. Siguiente: Etapa 6 (pruebas finales y puesta en producción).

## Estructura

```
supabase/migrations/   0001 fundamentos · 0002 tablas · 0003 funciones/triggers · 0004 RLS y permisos
                       0005 storage · 0006 datos de referencia · 0007 ficha pública y límites de uso · 0008 administración · 0009 servicios
supabase/functions/    public-profile y share-location (Edge Functions públicas) + _shared
scripts/               deploy-functions.sh
a/index.html           página de la ficha pública (se publica en /a/)
src/public/            código de la ficha pública (sin React, ~5 KB comprimidos)
supabase/tests/        rls.test.sql (pruebas de seguridad) · run_local.sh · support/local_mock.sql
src/lib/               supabase (cliente), api (acceso a datos), auth, validation, labels, errors, image
src/components/        ui (botones/campos), AnimalForm, PhoneForm, PhotoManager, PetPhoto, Turnstile, SiteChrome
src/pages/             Landing, Legal, auth/* (login, registro, verificar, recuperar, restablecer), panel/*
src/styles/            tokens.css (colores Huellitas) y ui.css (componentes base); CSS Modules por pantalla
src/test/              pruebas (Vitest + Testing Library) con Supabase simulado
.github/workflows/     despliegue automático a GitHub Pages
public/robots.txt      Disallow: /a/
```

## Tipografía

Títulos en Nunito y texto en DM Sans (variables `--font-head` y `--font` en `src/styles/tokens.css`; se cargan desde Google Fonts en `index.html`).
La ficha pública del QR usa la fuente del sistema para cargar liviana y sin pedidos externos.

## Menú móvil

`src/components/BottomNav.tsx`: menú inferior (menos de 1000 px) que se muestra con sesión iniciada en el panel,
la portada, la guía, las páginas legales y administración. Sin sesión no aparece.

## Logo

Los archivos están en `public/icons/`: `logo.webp` (cabecera y pie; tamaños en `.logo` de `src/styles/ui.css`),
`favicon.png`, `apple-touch-icon.png` y los tres iconos de la PWA. Al cambiarlos, subir `VERSION` en
`public/sw.js` para que las apps ya instaladas descarten los anteriores.
El fondo usa el mismo degradado que los botones (`--grad-primary`); si cambia ese color, regenerar los iconos.
`icon.svg` (logo anterior) ya no se usa y se puede borrar.

Después de cambiar el nombre hay que volver a desplegar las funciones (`./scripts/deploy-functions.sh`)
para que el correo de aviso diga «Huellitas».

## Puesta en marcha

1. **Crear el proyecto en Supabase** (producción: plan de pago; el gratuito pausa proyectos inactivos).
2. **Aplicar el esquema:** `supabase link --project-ref <ref>` y `supabase db push`.
3. **Configurar Auth** (Dashboard > Authentication):
   - Email: *Confirm email* activado; longitud mínima de contraseña 10; protección de contraseñas filtradas activada.
   - URL Configuration: *Site URL* = tu dominio; añadir `https://tu-dominio/` a *Redirect URLs*.
   - Activar CAPTCHA (Turnstile) para registro y recuperación de contraseña.
4. **Primer administrador** (SQL Editor, una sola vez, tras registrarte desde la app):
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'tu@correo.com';
   ```
5. **Generar tipos TypeScript:** `npm run db:types`.
6. **GitHub Pages:**
   - Repo > Settings > Pages > Source: *GitHub Actions*; configurar el dominio propio y *Enforce HTTPS*.
   - Settings > Secrets and variables > Actions > **Variables**: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
   - La clave `service_role` jamás va al repositorio: solo en los secretos de las Edge Functions.
7. **Retención de datos:** programar `select public.purge_expired_data();` a diario (pg_cron o Edge Function).

## Pruebas de seguridad

`supabase/tests/rls.test.sql` verifica unas 100 condiciones (RLS en todas las tablas, aislamiento entre usuarios,
`anon` sin acceso, anti-escalada de privilegios, auditoría inmutable, límites, cascadas, Storage).

- Local (PostgreSQL con entorno Supabase simulado): `npm run db:test:local`
- Contra Supabase local (`supabase start`): `psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql`
  después de `supabase db reset`.

Regla: **toda migración nueva debe pasar este test antes de aplicarse.** Las funciones nuevas se revocan de
`public/anon/authenticated` y se conceden explícitamente.

## Decisiones técnicas clave

- `anon` no tiene permisos sobre ninguna tabla ni función. La ficha pública (Etapa 4) usará una Edge Function con lista blanca.
- `authenticated` solo puede escribir las columnas concedidas (no puede fijar `owner_id`, estados internos, marcas de tiempo, etc.).
- `qr_identifiers`, historial, escaneos, ubicaciones y notificaciones se crean únicamente por triggers, RPC o `service_role`.
- Los administradores leen cuentas, QR, tickets, errores y auditoría; **no** leen fichas, salud ni teléfonos.
- Eliminar un animal es definitivo (cascada); así se respeta el derecho de supresión de datos.
  El cliente debe borrar antes las fotos del bucket (Storage no se limpia por SQL).
- `admin_audit_log` no tiene clave foránea a usuarios y es de solo agregado (trigger).

## Etapa 3 · Interfaz (incluido)

- **Landing** según la maqueta aprobada (Huellitas): cómo funciona, beneficios, especies, preguntas frecuentes, llamado a la acción.
- **Autenticación:** registro con verificación de correo, inicio/cierre de sesión, recuperación y cambio de contraseña, captcha Turnstile opcional.
- **Panel:** mis mascotas, alta en 2 pasos, ficha con pestañas (datos y fotos, salud y cuidados por especie, contacto visible, estado con historial), eliminación con confirmación, teléfonos y cuenta.
- **Fotos:** se reducen y recomprimen en el navegador (WebP, sin metadatos EXIF) y se guardan en el bucket privado; se muestran con URL firmadas.
- **Enrutado:** `HashRouter` (`/#/panel`), compatible con GitHub Pages sin 404.html.

### Configuración adicional de Supabase para esta etapa
- Authentication > URL Configuration > *Redirect URLs*: agregar `https://TU-DOMINIO/**`.
- Si activás CAPTCHA en Supabase, definir `VITE_TURNSTILE_SITE_KEY` (variable del repositorio) con la misma cuenta de Turnstile.

### Comandos
`npm run dev` · `npm test` · `npm run build` · `npm run db:test:local` (pruebas de RLS)

## Etapa 4 · Identificación (incluido)

- **Pestaña "Código QR"** en cada mascota: vista, descarga PNG (512/1024/2048 px) y SVG, impresión en 2,5/3/4/5 cm con 1, 6 o 12 copias, y reemplazo del código (el anterior deja de funcionar, la ficha se conserva).
- **Ficha pública** en `https://TU-DOMINIO/a/#CODIGO`: carga con estado 200 (sin trucos de 404), el código viaja en el `#` (no llega al hosting), sin indexación (`noindex`, `robots.txt`), sin fuentes ni pedidos externos, sin `Referer`.
- **Ubicación voluntaria:** GPS (una sola lectura, solo tras tocar el botón y con confirmación antes de enviar) o texto escrito. Si no se envía, no se guarda nada.
- **Avisos:** pestaña "Ubicaciones recibidas", sección "Avisos" con contador, y correo opcional (sin coordenadas) vía Resend.
- **PWA:** instalable en Android/iOS/escritorio. El service worker usa red primero para páginas (el estado perdido/encontrado siempre está al día) y nunca toca ni guarda peticiones a Supabase.
- **Seguridad de la ficha pública:** el visitante nunca lee tablas. Una función con lista blanca devuelve solo los campos permitidos; límites de frecuencia y bloqueo de enumeración de códigos; hash de IP con sal diaria (la IP nunca se guarda); captcha opcional en el envío de ubicación; tope por animal.

### Puesta en marcha de esta etapa
1. Aplicar la migración nueva: `supabase db push`.
2. Secretos de las funciones (`supabase secrets set ...`):
   - `HASH_SALT` (obligatorio): `openssl rand -hex 32`
   - `ALLOWED_ORIGIN`: `https://TU-DOMINIO`
   - `TURNSTILE_SECRET_KEY` (recomendado; con la misma cuenta de la clave de sitio)
   - `RESEND_API_KEY`, `MAIL_FROM` y `PUBLIC_BASE_URL` (solo si querés el aviso por correo; el dominio de `MAIL_FROM` debe estar verificado en Resend)
3. Desplegar: `./scripts/deploy-functions.sh` (usa `--no-verify-jwt`, necesario porque quien escanea no tiene sesión).
4. Variable del repositorio `VITE_PUBLIC_BASE_URL` = tu dominio. **No imprimas ni grabes chapitas hasta tenerla definida**: la pestaña QR avisa mientras la dirección sea provisoria.
5. Programar `select public.purge_expired_data();` a diario (también limpia los contadores de límite).

### Pruebas
- `npm test`: 129 pruebas (validaciones, pantallas, Edge Functions, QR, ficha pública, administración).
- `npm run db:test:local`: 305 comprobaciones de seguridad y de las funciones SQL (si el script no es ejecutable: `bash supabase/tests/run_local.sh`).
- Una prueba decodifica el QR generado y verifica que contiene exactamente la URL con el código, también con 15 % de daño.

### Decisiones de esta etapa
- La ficha pública **no muestra el número de microchip** ni domicilio ni correo (no figuran en tu lista de campos públicos).
- Se ve primero el estado, luego foto, nombre y botones de contacto, y después salud y cuidados: ante una emergencia se actúa primero.
- Si el animal figura como **fallecido** se conserva la ficha con aviso respetuoso y no se ofrece compartir ubicación.
- Los escaneos y las ubicaciones se conservan 90 y 180 días respectivamente (configurable en `app_settings`).

### Pendiente
- **Sin definir:** dominio, eliminación de la propia cuenta (requiere Edge Function con service_role), textos legales definitivos (hay un borrador marcado).

## Etapa 5 · Administración (incluido)

Entrar en `/#/admin` (solo cuentas con rol de administrador; el botón «Administración» aparece en el panel).

- **Resumen:** totales de usuarios, animales (por estado y por tipo), perdidos, *reencuentros declarados*, códigos QR, escaneos, ubicaciones, solicitudes abiertas y errores; más tres gráficos de 30 días.
- **Usuarios:** lista con búsqueda (nombre/correo), cantidad de animales y último ingreso; suspender y reactivar cuentas con motivo obligatorio.
- **Códigos QR:** listado con **código enmascarado**, ordenado por escaneos recientes (para detectar usos anormales); suspender y restaurar con motivo.
- **Soporte:** solicitudes con estado y respuesta (la persona la ve en su panel, en *Soporte*).
- **Errores:** fallos de la ficha pública y del envío de ubicación (se guardan sin datos personales).
- **Auditoría:** registro de solo agregado de cada acción administrativa (quién, qué, a quién y por qué).
- **Parámetros:** límites del sistema con rango validado; cada cambio queda auditado con el valor anterior y el nuevo.
- **Soporte para usuarios:** nueva sección *Soporte* en el panel (`/#/panel/soporte`).

### Qué puede y qué no puede hacer un administrador
- **Puede:** ver totales, nombre y correo de las cuentas, cantidad de animales por cuenta, códigos QR enmascarados con su actividad, solicitudes de soporte, errores y auditoría; suspender/reactivar cuentas y QR; responder tickets; ajustar parámetros.
- **No puede:** ver fichas, salud, teléfonos ni ubicaciones; ver contraseñas ni credenciales; ver un código QR completo; modificar ni borrar la auditoría; suspenderse a sí mismo ni a otro administrador; asignar roles (se hace solo con SQL).
- Toda función de administración verifica el rol **dentro de la base de datos**; ocultar pantallas en la app es solo comodidad.
- **Suspender una cuenta** impide crear o editar datos y oculta sus fichas públicas, pero no cierra su sesión ni borra nada; es reversible.

### Puesta en marcha de esta etapa
1. `supabase db push` (aplica `0008_admin.sql`).
2. Volver a desplegar las funciones para que registren sus errores: `./scripts/deploy-functions.sh`.
3. Tu cuenta ya tiene el rol (`user_roles`). Para otro administrador: `insert into public.user_roles (user_id, role) select id, 'admin' from auth.users where email = '...';`

### Decisiones de esta etapa
- Los **reencuentros** se muestran como *declarados por el responsable* (pasar de perdido a activo/encontrado). No se verifican, y se aclara en pantalla.
- Los escaneos y ubicaciones solo se pueden contar dentro de su plazo de conservación (90/180 días). **Pendiente de decidir:** guardar un resumen diario con solo contadores para tener historia más larga.
- El administrador ve el **correo** de cada cuenta (necesario para gestionar cuentas y responder soporte). La lista no se audita; las acciones sí.
- La respuesta a un ticket la ve la persona en su panel.
- El parámetro *Máximo de fotos por mascota* también se aplica en la pantalla de fotos.

### Pendiente
- **Etapa 6:** pruebas con dispositivos reales (escaneo, llamadas/WhatsApp, permisos de GPS), rendimiento y revisión de accesibilidad.
- **Sin definir:** dominio, plan B del código escrito y chapita doble (propuesta conversada, no implementada), eliminación de la propia cuenta, textos legales definitivos.

## Despliegue: subcarpeta de GitHub Pages o dominio propio

La app necesita saber **dónde vive** (su «ruta base»):

| Situación | Ruta base | Qué hacer |
|---|---|---|
| `npm run dev` (tu computadora) | `/` | Nada. En desarrollo siempre es `/`. |
| GitHub Pages sin dominio (`usuario.github.io/repo`) | `/repo/` | Nada: GitHub Actions la toma sola del nombre del repositorio. |
| Dominio propio (`huellita.ar`) | `/` | Crear la variable del repositorio `VITE_BASE_PATH` con el valor `/`. |
| Otra ruta cualquiera | la que sea | Definir `VITE_BASE_PATH` (ej. `/mi-app/`). |

La ruta base se aplica a los archivos, a los enlaces de los correos de verificación y recuperación, a la dirección grabada en el QR, al service worker y al manifiesto de la PWA.

> **Importante:** mientras uses `github.io`, la pestaña QR avisa en rojo que la dirección es provisoria. **No imprimas chapitas** hasta tener el dominio definitivo y la variable `VITE_PUBLIC_BASE_URL` cargada.
> `robots.txt` solo funciona en la raíz de un dominio; en una subcarpeta, la ficha pública se protege con su etiqueta `noindex`.

## Servicios (incluido)

Sección pública (`/#/guia`) donde la gente encuentra dónde grabar la chapita, comprar alimento y otros servicios para animales. Es **publicidad**: se marca así en cada aviso.

- **Búsqueda con sugerencias:** al escribir provincia, ciudad o código postal (4 números) se sugieren solo lugares que ya tienen avisos. Ignora tildes y mayúsculas (`parana` encuentra *Paraná*).
- **Filtros:** provincia (las 24 jurisdicciones), ciudad, código postal y tipo de comercio.
- **Diseño:** barra de filtros arriba (buscador, cantidad de resultados, provincias y tipos) y debajo las tarjetas: 1 en celular, 2 desde 700 px y 3 desde 1100 px (para dejar solo 2, quitar la regla de 1100 px en `Directory.module.css`). Las tarjetas de una fila miden lo mismo: el texto largo se recorta y los botones quedan abajo. 
- **Tarjeta:** categoría, descripción, servicios, dirección, **Llamar**, **WhatsApp**, **Ver en el mapa** (Google Maps, por coordenadas si las cargaste o por dirección) y **Sitio web** (`nofollow sponsored`).
- **Orden:** primero lo que coincide con el lugar elegido; después los que *envían a todo el país*. Dentro de cada grupo el orden rota en cada visita, para que ningún aviso quede siempre primero.
- **Cobro manual:** cada aviso tiene «Vigente hasta». Al vencer deja de mostrarse solo. Se renueva con un clic (+1 mes, +3, +12) y se puede pausar sin perder datos. La nota interna (por ejemplo «pagó por transferencia») **nunca** se publica ni se copia a la auditoría.
- **Administración:** `/#/admin/guia`. El resumen del panel muestra vigentes, por vencer (7 días), vencidos y pausados.
- **Categorías:** chapitas y grabados, forrajerías, peluquerías y estética, guarderías y hoteles, paseadores y adiestramiento, tiendas y accesorios, otros. *(No se incluyeron veterinarias: tu documento original excluía un directorio veterinario; se puede agregar si lo decidís.)*
- **Nombre de la sección:** «Servicios». Se cambia en un solo lugar: `GUIDE_NAME` en `src/lib/directoryData.ts`.
- **Seguridad:** el público consulta solo a través de la función `directory` (con límite de consultas); no puede leer las tablas. Los logos van a un bucket público de solo lectura donde únicamente escriben administradores.

### Puesta en marcha
1. `supabase db push` (aplica `0009_directory.sql`).
2. `./scripts/deploy-functions.sh` (despliega también `directory`).
3. Opcional: variable `VITE_ADVERTISE_CONTACT` (un correo o un WhatsApp con `+`) para mostrar «¿Tenés un emprendimiento? Escribinos». Si está vacía, no se muestra nada.
4. Cargar los primeros avisos desde `/#/admin/guia`.

### Decisiones a revisar
- Para que los avisos se vean en Google conviene dominio propio y páginas con direcciones normales (hoy la app usa rutas con `#`). Se puede resolver más adelante.
- Para facturar los cobros y redactar términos para anunciantes conviene consultar a un contador / profesional legal.
