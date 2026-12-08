# Plataforma universal de identificación animal (QR)

Estado: **Etapas 1-3 completadas** (planificación, infraestructura, interfaz). Siguiente: Etapa 4 (identificación: QR, ficha pública, ubicación voluntaria).

## Estructura

```
supabase/migrations/   0001 fundamentos · 0002 tablas · 0003 funciones/triggers · 0004 RLS y permisos
                       0005 storage · 0006 datos de referencia
supabase/tests/        rls.test.sql (pruebas de seguridad) · run_local.sh · support/local_mock.sql
src/lib/               supabase (cliente), api (acceso a datos), auth, validation, labels, errors, image
src/components/        ui (botones/campos), AnimalForm, PhoneForm, PhotoManager, PetPhoto, Turnstile, SiteChrome
src/pages/             Landing, Legal, auth/* (login, registro, verificar, recuperar, restablecer), panel/*
src/styles/            tokens.css (colores HUELLA) y ui.css (componentes base); CSS Modules por pantalla
src/test/              pruebas (Vitest + Testing Library) con Supabase simulado
.github/workflows/     despliegue automático a GitHub Pages
public/robots.txt      Disallow: /a/
```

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

- **Landing** según la maqueta aprobada (HUELLA): cómo funciona, beneficios, especies, preguntas frecuentes, llamado a la acción.
- **Autenticación:** registro con verificación de correo, inicio/cierre de sesión, recuperación y cambio de contraseña, captcha Turnstile opcional.
- **Panel:** mis mascotas, alta en 2 pasos, ficha con pestañas (datos y fotos, salud y cuidados por especie, contacto visible, estado con historial), eliminación con confirmación, teléfonos y cuenta.
- **Fotos:** se reducen y recomprimen en el navegador (WebP, sin metadatos EXIF) y se guardan en el bucket privado; se muestran con URL firmadas.
- **Enrutado:** `HashRouter` (`/#/panel`), compatible con GitHub Pages sin 404.html.

### Configuración adicional de Supabase para esta etapa
- Authentication > URL Configuration > *Redirect URLs*: agregar `https://TU-DOMINIO/**`.
- Si activás CAPTCHA en Supabase, definir `VITE_TURNSTILE_SITE_KEY` (variable del repositorio) con la misma cuenta de Turnstile.

### Comandos
`npm run dev` · `npm test` · `npm run build` · `npm run db:test:local` (pruebas de RLS)

### Pendiente para etapas siguientes
- **Etapa 4:** pestaña QR (ver, descargar PNG/SVG, imprimir, reemplazar), ficha pública, ubicación voluntaria, ubicaciones recibidas, notificaciones, PWA.
- **Etapa 5:** panel de administración, auditoría, soporte.
- **Sin definir:** eliminación de la propia cuenta (requiere una Edge Function con service_role), cambio de correo, política de privacidad/términos definitivos (hay un borrador marcado), dominio.
