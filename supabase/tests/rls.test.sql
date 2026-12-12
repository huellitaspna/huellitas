-- =====================================================================
-- Pruebas de seguridad (RLS, permisos, integridad). Se ejecutan como superusuario
-- y cambian de rol con SET ROLE. Todo queda dentro de una transacción con ROLLBACK.
-- Uso:  psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql
-- =====================================================================
\set ON_ERROR_STOP on
\set A '''aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'''
\set B '''bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'''
\set ADM '''cccccccc-cccc-cccc-cccc-cccccccccccc'''
begin;

create schema tests;
grant usage on schema tests to public;

create function tests.assert(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is distinct from true then
    raise exception using errcode = 'TS001', message = format('FALLÓ: %s', label);
  end if;
  raise notice 'ok  - %', label;
end $$;

-- Espera que la sentencia lance un error (permiso, RLS, restricción, etc.)
create function tests.expect_error(stmt text, label text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlstate = 'TS001' then raise; end if;
    raise notice 'ok  - % (error esperado: %)', label, left(sqlerrm, 70);
    return;
  end;
  raise exception using errcode = 'TS001', message = format('FALLÓ: %s (se esperaba error y no hubo)', label);
end $$;

-- Espera que la sentencia DML afecte exactamente n filas (RLS filtra el resto)
create function tests.expect_rows(stmt text, n integer, label text) returns void language plpgsql as $$
declare got integer;
begin
  execute stmt;
  get diagnostics got = row_count;
  perform tests.assert(got = n, format('%s (filas afectadas: %s)', label, got));
end $$;

create function tests.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid::text, true);
  set local role authenticated;
end $$;

-- ---------- Datos base (superusuario) ----------
insert into auth.users (id, email, raw_user_meta_data) values
  (:A,   'a@test.local',     '{"full_name":"Ana"}'),
  (:B,   'b@test.local',     '{}'),
  (:ADM, 'admin@test.local', '{"full_name":"Admin"}');
insert into public.user_roles (user_id, role) values (:ADM, 'admin');

\echo '--- 1. Estructura ---'
select tests.assert((select count(*) from public.profiles) = 3, 'perfil creado automáticamente al registrarse');
select tests.assert((select full_name from public.profiles where id = :B) = 'b', 'nombre por defecto tomado del correo');
select tests.assert(not exists (
  select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), 'RLS activo en TODAS las tablas de public');
select tests.assert(not exists (
  select 1 from information_schema.role_table_grants
  where grantee = 'anon' and table_schema = 'public'), 'anon sin ningún permiso sobre tablas');
select tests.assert(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')), 'anon no puede ejecutar ninguna función de public');
select tests.assert(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname <> all (array['is_admin','account_is_active','owns_animal','replace_my_qr','admin_stats','admin_list_users','admin_set_account_status','admin_list_qr','admin_suspend_qr','admin_restore_qr','admin_list_tickets','admin_update_ticket','admin_list_audit','admin_update_setting','admin_save_ad','admin_list_ads','admin_delete_ad','admin_directory_summary'])
    and has_function_privilege('authenticated', p.oid, 'execute')), 'authenticated solo ejecuta las funciones previstas');
select tests.assert((select public_bucket from (select public as public_bucket from storage.buckets where id = 'animal-photos') s) = false, 'bucket de fotos es privado');

\echo '--- 2. Usuario A: alta de animal y registros derivados ---'
select tests.login(:A);
insert into public.animals (name, species_id) select 'Luna', id from public.species where slug = 'perro';
select id as luna from public.animals where name = 'Luna' \gset
select tests.assert((select count(*) from public.animals) = 1, 'A ve su animal');
select tests.assert((select count(*) from public.qr_identifiers where animal_id = :'luna' and status = 'active') = 1, 'se crea un QR activo automáticamente');
select tests.assert((select length(public_code) from public.qr_identifiers where animal_id = :'luna') = 22, 'código público de 22 caracteres (128 bits)');
select tests.assert((select count(*) from public.animal_health where animal_id = :'luna') = 1, 'se crea la ficha de salud vacía');
select tests.assert((select count(*) from public.animal_status_history where animal_id = :'luna') = 1, 'se crea el historial inicial');
select tests.expect_error(format('insert into public.animals (name, species_id, owner_id) values (''X'', 1, %L)', :B), 'A no puede crear animales a nombre de B');
select tests.expect_error('insert into public.animals (name, species_id, status_changed_at) values (''X'', 1, now())', 'A no puede fijar status_changed_at');
select tests.expect_error('insert into public.animals (name, species_id, microchip_number) values (''X'', 1, ''<script>'')', 'microchip inválido rechazado');

update public.animals set status = 'lost' where id = :'luna';
select tests.assert((select new_status::text || '<-' || old_status::text from public.animal_status_history where animal_id = :'luna' order by id desc limit 1) = 'lost<-active', 'cambio de estado queda en el historial');
select tests.expect_error(format('update public.animals set owner_id = %L where id = %L', :B, :'luna'), 'A no puede transferir el animal a otro dueño');

update public.animal_health set allergies = 'Pollo', species_details = '{"neutered": true}' where animal_id = :'luna';
select tests.expect_error(format('update public.animal_health set species_details = %L where animal_id = %L', '{"hack": 1}', :'luna'), 'clave no permitida en species_details');
select tests.expect_error(format('update public.animal_health set health_updated_at = now() - interval ''1 year'' where animal_id = %L', :'luna'), 'A no puede falsear health_updated_at');

\echo '--- 3. Teléfonos ---'
insert into public.contact_phones (kind, phone_e164, is_whatsapp) values ('primary', '+5491112345678', true);
select id as phone_a from public.contact_phones \gset
select tests.expect_error('insert into public.contact_phones (kind, phone_e164) values (''primary'', ''+5491100000000'')', 'solo un teléfono principal por usuario');
select tests.expect_error('insert into public.contact_phones (kind, phone_e164) values (''alternate'', ''1234'')', 'teléfono sin formato E.164 rechazado');
insert into public.animal_public_phones (animal_id, phone_id) values (:'luna', :'phone_a');
select tests.assert((select count(*) from public.animal_public_phones) = 1, 'A publica su teléfono en su animal');
reset role;

\echo '--- 4. Usuario B ---'
select tests.login(:B);
insert into public.animals (name, species_id) select 'Rex', id from public.species where slug = 'gato';
insert into public.contact_phones (kind, phone_e164) values ('primary', '+5491198765432');
reset role;
select id as rex from public.animals where name = 'Rex' \gset
select id as phone_b from public.contact_phones where user_id = :B \gset

select tests.login(:B);
select tests.assert((select count(*) from public.animals) = 1, 'B solo ve su propio animal');
select tests.assert((select count(*) from public.animals where id = :'luna') = 0, 'B no ve el animal de A');
select tests.assert((select count(*) from public.animal_health where animal_id = :'luna') = 0, 'B no ve la salud del animal de A');
select tests.assert((select count(*) from public.qr_identifiers where animal_id = :'luna') = 0, 'B no ve el QR de A');
select tests.assert((select count(*) from public.animal_status_history where animal_id = :'luna') = 0, 'B no ve el historial de A');
select tests.assert((select count(*) from public.contact_phones where user_id = :A) = 0, 'B no ve los teléfonos de A');
select tests.assert((select count(*) from public.animal_public_phones where animal_id = :'luna') = 0, 'B no ve los teléfonos publicados de A');
select tests.assert((select count(*) from public.profiles) = 1, 'B solo ve su propio perfil');
select tests.expect_rows(format('update public.animals set name = ''Hack'' where id = %L', :'luna'), 0, 'B no puede modificar el animal de A');
select tests.expect_rows(format('update public.animals set status = ''deceased'' where id = %L', :'luna'), 0, 'B no puede cambiar el estado del animal de A');
select tests.expect_rows(format('delete from public.animals where id = %L', :'luna'), 0, 'B no puede borrar el animal de A');
select tests.expect_rows(format('update public.animal_health set allergies = ''x'' where animal_id = %L', :'luna'), 0, 'B no puede editar la salud del animal de A');
select tests.expect_error(format('insert into public.animal_photos (animal_id, storage_path) values (%L, %L)', :'luna', :B || '/' || :'luna' || '/f.webp'), 'B no puede añadir fotos al animal de A');
select tests.expect_error(format('insert into public.animal_public_phones (animal_id, phone_id) values (%L, %L)', :'rex', :'phone_a'), 'B no puede publicar el teléfono de A');
select tests.expect_error(format('select public.replace_my_qr(%L)', :'luna'), 'B no puede reemplazar el QR de A');
select tests.expect_error('insert into public.qr_identifiers (animal_id) select id from public.animals', 'authenticated no puede crear QR directamente');
select tests.expect_error('update public.qr_identifiers set status = ''active''', 'authenticated no puede modificar QR directamente');
reset role;

\echo '--- 5. Reemplazo de QR (A) ---'
select public_code as old_code from public.qr_identifiers where animal_id = :'luna' and status = 'active' \gset
select tests.login(:A);
select public.replace_my_qr(:'luna', 'chapita perdida') as new_code \gset
select tests.assert(:'new_code' <> :'old_code' and length(:'new_code') = 22, 'se genera un código nuevo distinto');
select tests.assert((select count(*) from public.qr_identifiers where animal_id = :'luna' and status = 'active') = 1, 'queda exactamente un QR activo');
select tests.assert((select status::text from public.qr_identifiers where public_code = :'old_code') = 'replaced', 'el QR anterior queda inutilizado');
select tests.assert((select count(*) from public.animals where id = :'luna' and status = 'lost') = 1, 'el perfil y sus datos se conservan');
reset role;
select tests.assert((select replaced_by from public.qr_identifiers where public_code = :'old_code') = (select id from public.qr_identifiers where public_code = :'new_code'), 'el QR viejo apunta al nuevo');

\echo '--- 6. Escalada de privilegios ---'
select tests.login(:A);
select tests.expect_error(format('insert into public.user_roles (user_id, role) values (%L, ''admin'')', :A), 'usuario no puede asignarse rol admin');
select tests.expect_error(format('update public.profiles set account_status = ''suspended'' where id = %L', :A), 'usuario no puede cambiar su account_status');
select tests.expect_error('insert into public.admin_audit_log (admin_id, action) values (gen_random_uuid(), ''x'')', 'usuario no puede escribir auditoría');
select tests.expect_error('insert into public.scan_events (qr_id, animal_id) select id, animal_id from public.qr_identifiers limit 1', 'usuario no puede fabricar eventos de escaneo');
select tests.expect_error('update public.app_settings set value = ''9999''', 'usuario no puede cambiar parámetros');
select tests.assert((select count(*) from public.error_logs) = 0, 'usuario común no lee error_logs (RLS)');
reset role;

\echo '--- 7. Administrador ---'
insert into public.admin_audit_log (admin_id, action, target_type) values (:ADM, 'test', 'x');
select tests.login(:A);
select tests.assert((select count(*) from public.admin_audit_log) = 0, 'usuario común no lee la auditoría');
reset role;
select tests.login(:ADM);
select tests.assert(public.is_admin(), 'is_admin() verdadero para admin');
select tests.assert((select count(*) from public.admin_audit_log) = 1, 'admin lee la auditoría');
select tests.assert((select count(*) from public.profiles) = 3, 'admin lista los usuarios');
select tests.assert((select count(*) from public.qr_identifiers) = 0, 'admin NO lee códigos QR por tabla (usa funciones con código enmascarado)');
select tests.assert((select count(*) from public.animals) = 0, 'admin NO lee fichas de animales');
select tests.assert((select count(*) from public.animal_health) = 0, 'admin NO lee información de salud');
select tests.assert((select count(*) from public.contact_phones) = 0, 'admin NO lee teléfonos');
select tests.expect_error('insert into public.user_roles (user_id, role) values (gen_random_uuid(), ''admin'')', 'admin tampoco escribe roles desde la app');
select tests.expect_error('insert into public.admin_audit_log (admin_id, action) values (gen_random_uuid(), ''falso'')', 'admin tampoco escribe la auditoría directamente');
reset role;
select tests.expect_error('update public.admin_audit_log set action = ''borrado''', 'la auditoría no se puede modificar (ni siquiera como superusuario)');
select tests.expect_error('delete from public.admin_audit_log', 'la auditoría no se puede borrar');

\echo '--- 8. Ubicaciones y notificaciones ---'
select tests.expect_error(format('insert into public.shared_locations (animal_id, kind) values (%L, ''gps'')', :'luna'), 'GPS sin coordenadas rechazado');
select tests.expect_error(format('insert into public.shared_locations (animal_id, kind, latitude, longitude, manual_text) values (%L, ''manual'', 1, 1, ''Plaza'')', :'luna'), 'manual con coordenadas rechazado');
select tests.expect_error(format('insert into public.shared_locations (animal_id, kind, latitude, longitude) values (%L, ''gps'', 91, 0)', :'luna'), 'latitud fuera de rango rechazada');
insert into public.shared_locations (animal_id, kind, latitude, longitude, accuracy_m) values (:'luna', 'gps', -34.6037, -58.3816, 12.5);
insert into public.shared_locations (animal_id, kind, manual_text) values (:'luna', 'manual', 'Plaza San Martín, frente a la fuente');
select id as loc from public.shared_locations where kind = 'gps' \gset
select tests.login(:A);
select tests.assert((select count(*) from public.shared_locations) = 2, 'A ve las ubicaciones de su animal');
select tests.assert((select count(*) from public.notifications where type = 'location_shared') = 2, 'A recibe una notificación por ubicación');
select tests.expect_rows(format('update public.shared_locations set read_at = now() where id = %L', :'loc'), 1, 'A marca la ubicación como leída');
select tests.expect_error(format('update public.shared_locations set latitude = 0 where id = %L', :'loc'), 'A no puede alterar coordenadas recibidas');
select tests.expect_error(format('insert into public.shared_locations (animal_id, kind, manual_text) values (%L, ''manual'', ''inventada'')', :'luna'), 'A no puede insertar ubicaciones directamente');
reset role;
select tests.login(:B);
select tests.assert((select count(*) from public.shared_locations) = 0, 'B no ve ubicaciones de A');
select tests.assert((select count(*) from public.notifications) = 0, 'B no ve notificaciones de A');
select tests.expect_rows(format('update public.shared_locations set read_at = now() where id = %L', :'loc'), 0, 'B no puede tocar ubicaciones de A');
reset role;

\echo '--- 9. Soporte ---'
select tests.login(:A);
insert into public.support_tickets (subject, message) values ('Consulta QR', 'No puedo descargar mi código QR en SVG.');
select tests.expect_error('insert into public.support_tickets (subject, message, status) values (''Hola'', ''Mensaje de prueba largo'', ''closed'')', 'usuario no puede fijar estado del ticket');
select tests.expect_error('update public.support_tickets set status = ''closed''', 'usuario no puede cerrar tickets');
reset role;
select tests.login(:B);
select tests.assert((select count(*) from public.support_tickets) = 0, 'B no ve tickets de A');
reset role;
select tests.login(:ADM);
select tests.assert((select count(*) from public.support_tickets) = 1, 'admin ve los tickets');
reset role;

\echo '--- 10. Anónimo (visitante sin sesión) ---'
set local role anon;
select tests.expect_error('select * from public.animals', 'anon no lee animals');
select tests.expect_error('select * from public.qr_identifiers', 'anon no lee qr_identifiers');
select tests.expect_error('select * from public.animal_health', 'anon no lee salud');
select tests.expect_error('select * from public.contact_phones', 'anon no lee teléfonos');
select tests.expect_error('select * from public.profiles', 'anon no lee perfiles');
select tests.expect_error('select * from public.species', 'anon no lee catálogo');
select tests.expect_error('insert into public.shared_locations (animal_id, kind, manual_text) values (gen_random_uuid(), ''manual'', ''abc'')', 'anon no inserta ubicaciones directamente');
select tests.expect_error('insert into public.scan_events (qr_id, animal_id) values (gen_random_uuid(), gen_random_uuid())', 'anon no inserta escaneos directamente');
select tests.expect_error(format('select public.replace_my_qr(%L)', :'luna'), 'anon no ejecuta replace_my_qr');
select tests.expect_error('select public.is_admin()', 'anon no ejecuta is_admin');
select tests.assert((select count(*) from storage.objects) = 0, 'anon no ve archivos');
reset role;


\echo '--- 10b. Ficha pública y ubicación voluntaria (Etapa 4) ---'
select tests.assert(has_function_privilege('service_role', 'public.get_public_profile(text,text,text)', 'execute'), 'service_role ejecuta get_public_profile');
select tests.assert(not has_function_privilege('authenticated', 'public.get_public_profile(text,text,text)', 'execute'), 'authenticated NO ejecuta get_public_profile');
select tests.assert(not has_function_privilege('anon', 'public.submit_shared_location(text,public.location_kind,numeric,numeric,numeric,text,text)', 'execute'), 'anon NO ejecuta submit_shared_location');
select tests.assert(not has_table_privilege('authenticated', 'public.rate_limits', 'select') and not has_table_privilege('anon', 'public.rate_limits', 'select'), 'rate_limits inaccesible para usuarios');

-- QR reemplazado, inexistente o mal formado: no hay ficha
select tests.assert(public.get_public_profile(:'old_code', 'h-old', 'mobile') is null, 'un QR reemplazado ya no abre la ficha');
select tests.assert(public.get_public_profile('AAAAAAAAAAAAAAAAAAAAAA', 'h-x', 'mobile') is null, 'un código inexistente no abre ninguna ficha');
select tests.assert(public.get_public_profile('corto', 'h-x', 'mobile') is null and public.get_public_profile(null, 'h-x', 'mobile') is null, 'un código mal formado no abre ninguna ficha');
select tests.assert((select count(*) from public.scan_events where abuse_hash in ('h-old', 'h-x')) = 0, 'los intentos fallidos no generan escaneos');

select public.get_public_profile(:'new_code', 'hash-a', 'mobile')::text as prof \gset
select tests.assert((:'prof'::jsonb) ->> 'name' = 'Luna', 'la ficha pública muestra el nombre');
select tests.assert((:'prof'::jsonb) ->> 'status' = 'lost', 'la ficha pública muestra el estado actual');
select tests.assert((:'prof'::jsonb) ->> 'owner_name' = 'Ana', 'la ficha pública muestra el nombre del responsable');
select tests.assert((:'prof'::jsonb) #>> '{health,allergies}' = 'Pollo', 'la ficha pública muestra la salud');
select tests.assert(jsonb_array_length((:'prof'::jsonb) -> 'phones') = 1 and (:'prof'::jsonb) #>> '{phones,0,phone}' = '+5491112345678', 'solo se muestran los teléfonos habilitados');
select tests.assert(not ((:'prof'::jsonb) ?| array['owner_id', 'id', 'animal_id', 'qr_id', 'email', 'microchip_number', 'address']), 'la ficha no expone identificadores internos, correo, microchip ni domicilio');
select tests.assert(:'prof' not like '%' || :'luna' || '%' and :'prof' not like '%aaaaaaaa-aaaa%' and :'prof' not like '%a@test.local%', 'la ficha no contiene los UUID de dueño/animal ni el correo');
select tests.assert((select count(*) from public.scan_events where abuse_hash = 'hash-a' and device_kind = 'mobile') = 1, 'el escaneo queda registrado sin datos personales');

update public.profiles set account_status = 'suspended' where id = :A;
select tests.assert(public.get_public_profile(:'new_code', 'h-s', 'desktop') is null, 'una cuenta suspendida oculta sus fichas');
update public.profiles set account_status = 'active' where id = :A;

-- Teléfonos: lo que el dueño no marcó como visible no sale
select tests.assert(jsonb_array_length((public.get_public_profile(:'new_code', 'h-b', 'desktop')) -> 'phones') = 1, 'solo el teléfono habilitado sale en la ficha');

-- Ubicación voluntaria
select public.submit_shared_location(:'new_code', 'gps', -34.6037, -58.3816, 15, null, 'hash-loc') as r1 \gset
select tests.assert((:'r1'::jsonb) ->> 'ok' = 'true' and ((:'r1'::jsonb) ->> 'notification_id') is not null, 'ubicación GPS aceptada y con notificación');
select tests.assert(not ((:'r1'::jsonb) ?| array['latitude', 'longitude']), 'la respuesta de la función no devuelve coordenadas');
select tests.assert((select count(*) from public.shared_locations where abuse_hash = 'hash-loc' and kind = 'gps' and latitude = -34.6037) = 1, 'se guarda la ubicación autorizada');
select tests.assert((public.submit_shared_location(:'new_code', 'manual', null, null, null, 'Esquina de Corrientes y Callao', 'hash-loc') ->> 'ok') = 'true', 'ubicación manual aceptada');
select tests.assert((select count(*) from public.shared_locations where kind = 'manual' and latitude is null and longitude is null and abuse_hash = 'hash-loc') = 1, 'la ubicación manual no guarda coordenadas');
select tests.assert((public.submit_shared_location(:'old_code', 'manual', null, null, null, 'Plaza', 'h') ->> 'reason') = 'not_found', 'no se acepta ubicación con un QR reemplazado');
select tests.expect_error(format('select public.submit_shared_location(%L, ''gps'', 100, 0, 1, null, ''h'')', :'new_code'), 'coordenadas fuera de rango rechazadas');
select tests.expect_error(format('select public.submit_shared_location(%L, ''manual'', null, null, null, ''ab'', ''h'')', :'new_code'), 'texto de ubicación demasiado corto rechazado');
do $$ begin
  for i in 1..8 loop
    perform public.submit_shared_location((select public_code from public.qr_identifiers where status = 'active' and animal_id = (select id from public.animals where name = 'Luna')), 'manual', null, null, null, 'Lugar de prueba ' || i, 'hash-flood');
  end loop;
end $$;
select tests.assert((public.submit_shared_location(:'new_code', 'manual', null, null, null, 'Una más', 'hash-flood') ->> 'reason') = 'rate_limited', 'tope por animal: no se puede inundar al responsable');

-- Fallecido: la ficha se conserva, pero no se aceptan ubicaciones
update public.animals set status = 'deceased' where id = :'luna';
select tests.assert((public.get_public_profile(:'new_code', 'h-d', 'mobile')) ->> 'status' = 'deceased', 'la ficha de un fallecido se conserva');
select tests.assert((public.submit_shared_location(:'new_code', 'manual', null, null, null, 'Plaza Italia', 'h-d') ->> 'reason') = 'unavailable', 'no se reciben ubicaciones de un animal fallecido');
update public.animals set status = 'lost' where id = :'luna';

-- Límite de frecuencia
select tests.assert(public.rate_limit_hit('t', 'h1', 60, 2) and public.rate_limit_hit('t', 'h1', 60, 2), 'rate_limit: permite hasta el máximo');
select tests.assert(not public.rate_limit_hit('t', 'h1', 60, 2), 'rate_limit: bloquea al superar el máximo');
select tests.assert(public.rate_limit_hit('t', 'h2', 60, 2), 'rate_limit: otro cliente no se ve afectado');
select tests.assert(public.rate_limit_count('t', 'h1', 60) = 3, 'rate_limit_count refleja los intentos');

-- Los dueños no ven datos de abuso
select tests.login(:A);
select tests.expect_error('select abuse_hash from public.shared_locations', 'el dueño no puede leer abuse_hash de ubicaciones');
select tests.expect_error('select abuse_hash from public.scan_events', 'el dueño no puede leer abuse_hash de escaneos');
select tests.expect_error('select * from public.shared_locations', 'select * exige columnas explícitas (protege columnas reservadas)');
select tests.assert((select count(*) from public.scan_events) >= 1, 'el dueño sí ve que hubo escaneos');
select tests.assert((select count(*) from public.shared_locations where kind = 'manual') >= 2, 'el dueño ve las ubicaciones recibidas');
reset role;


\echo '--- 10c. Administración (Etapa 5) ---'
-- (a) Solo administradores: usuarios comunes, anónimos y helpers internos
select tests.login(:A);
select tests.expect_error('select public.admin_stats()', 'usuario común no ejecuta admin_stats');
select tests.expect_error('select * from public.admin_list_users()', 'usuario común no lista usuarios');
select tests.expect_error(format('select public.admin_set_account_status(%L, ''suspended'', ''motivo valido'')', :B), 'usuario común no suspende cuentas');
select tests.expect_error('select * from public.admin_list_qr()', 'usuario común no lista QR');
select tests.expect_error('select public.admin_suspend_qr(gen_random_uuid(), ''motivo valido'')', 'usuario común no suspende QR');
select tests.expect_error('select public.admin_restore_qr(gen_random_uuid(), ''motivo valido'')', 'usuario común no restaura QR');
select tests.expect_error('select * from public.admin_list_tickets()', 'usuario común no lista tickets ajenos');
select tests.expect_error('select public.admin_update_ticket(gen_random_uuid(), ''closed'', null)', 'usuario común no modifica tickets');
select tests.expect_error('select * from public.admin_list_audit()', 'usuario común no lee la auditoría por función');
select tests.expect_error('select public.admin_update_setting(''max_open_tickets'', ''9''::jsonb)', 'usuario común no cambia parámetros');
select tests.expect_error('select public.require_admin()', 'helper interno require_admin no ejecutable');
select tests.expect_error('select public.log_admin_action(''x'', ''x'', ''x'')', 'nadie escribe auditoría llamando al helper');
reset role;
set local role anon;
select tests.expect_error('select public.admin_stats()', 'anon no ejecuta admin_stats');
select tests.expect_error('select * from public.admin_list_users()', 'anon no lista usuarios');
reset role;

-- (b) Métricas: solo totales, coinciden con los datos reales y no revelan datos privados
select tests.login(:A);
update public.animals set status = 'found' where id = :'luna';   -- reencuentro declarado: perdido -> encontrado
update public.animals set status = 'lost' where id = :'luna';
reset role;
insert into public.error_logs (source, message) values ('public-profile', 'prueba uno'), ('share-location', 'prueba dos');
insert into public.error_logs (source, message, occurred_at) values ('public-profile', 'error viejo', now() - interval '200 days');
select count(*) as n_animals from public.animals \gset
select count(*) as n_lost from public.animals where status = 'lost' \gset
select count(*) as n_qr_active from public.qr_identifiers where status = 'active' \gset
select count(*) as n_qr_replaced from public.qr_identifiers where status = 'replaced' \gset
select count(*) as n_scans30 from public.scan_events where scanned_at > now() - interval '30 days' \gset
select count(*) as n_locs30 from public.shared_locations where shared_at > now() - interval '30 days' \gset
select count(*) as n_reun from public.animal_status_history where old_status = 'lost' and new_status in ('active', 'found') \gset
select count(*) as n_decl30 from public.animal_status_history where new_status = 'lost' and changed_at > now() - interval '30 days' \gset
select count(*) as n_err24 from public.error_logs where occurred_at > now() - interval '24 hours' \gset
select count(*) as n_open from public.support_tickets where status <> 'closed' \gset
select tests.login(:ADM);
select public.admin_stats()::text as stats \gset
reset role;
select tests.assert(((:'stats')::jsonb #>> '{users,total}')::int = 3, 'métricas: total de usuarios');
select tests.assert(((:'stats')::jsonb #>> '{animals,total}')::int = :n_animals, 'métricas: total de animales');
select tests.assert(((:'stats')::jsonb #>> '{animals,by_status,lost}')::int = :n_lost and ((:'stats')::jsonb #>> '{lost,now}')::int = :n_lost, 'métricas: animales perdidos ahora');
select tests.assert(((:'stats')::jsonb #>> '{lost,declared_30d}')::int = :n_decl30, 'métricas: veces declarado perdido (30 días)');
select tests.assert(((:'stats')::jsonb #>> '{reunions_declared,total}')::int = :n_reun and :n_reun >= 1, 'métricas: reencuentros declarados (perdido -> encontrado/activo)');
select tests.assert(((:'stats')::jsonb #>> '{qr,active}')::int = :n_qr_active and ((:'stats')::jsonb #>> '{qr,replaced}')::int = :n_qr_replaced, 'métricas: QR por estado');
select tests.assert(((:'stats')::jsonb #>> '{activity,scans_30d}')::int = :n_scans30 and ((:'stats')::jsonb #>> '{activity,locations_30d}')::int = :n_locs30, 'métricas: escaneos y ubicaciones');
select tests.assert(((:'stats')::jsonb #>> '{operations,errors_24h}')::int = :n_err24 and ((:'stats')::jsonb #>> '{operations,open_tickets}')::int = :n_open, 'métricas: errores y tickets abiertos');
select tests.assert((:'stats')::jsonb #> '{animals,by_species}' @> '[{"name":"Perro"}]'::jsonb, 'métricas: animales por especie');
select tests.assert(jsonb_array_length((:'stats')::jsonb #> '{series,days}') = 30 and jsonb_array_length((:'stats')::jsonb #> '{series,scans}') = 30, 'métricas: series de 30 días');
select tests.assert(:'stats' not like '%Luna%' and :'stats' not like '%Ana%' and :'stats' not like '%Rex%' and :'stats' not like '%@%' and :'stats' not like '%5491112345678%' and :'stats' not like '%' || :'luna' || '%', 'las métricas no contienen nombres, correos, teléfonos ni identificadores');

-- (c) Usuarios
select tests.login(:ADM);
select tests.assert((select count(*) from public.admin_list_users()) = 3, 'admin lista los usuarios');
select tests.assert((select email from public.admin_list_users() where id = :A) = 'a@test.local', 'admin ve el correo de cada cuenta');
select tests.assert((select animals_count from public.admin_list_users() where id = :A) = 1, 'admin ve cuántos animales tiene cada cuenta (solo la cantidad)');
select tests.assert((select is_admin from public.admin_list_users() where id = :ADM), 'se marca quién es administrador');
select tests.assert((select count(*) from public.admin_list_users('ana')) = 1, 'búsqueda por nombre');
select tests.assert((select count(*) from public.admin_list_users('B@TEST')) = 1, 'búsqueda por correo sin distinguir mayúsculas');
select tests.assert((select count(*) from public.admin_list_users('%')) = 0, 'los comodines de búsqueda se escapan');
select tests.assert((select count(*) from public.admin_list_users(null, 2, 0)) = 2 and (select max(total_count) from public.admin_list_users(null, 2, 0)) = 3, 'paginación con total');
select tests.assert((select count(*) from public.admin_list_users(null, 1000, -5)) = 3, 'límites de página saneados');
reset role;

-- (d) Suspensión de cuentas
insert into auth.users (id, email, raw_user_meta_data) values ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'admin2@test.local', '{"full_name":"Otro Admin"}');
insert into public.user_roles (user_id, role) values ('dddddddd-dddd-dddd-dddd-dddddddddddd', 'admin');
select tests.login(:ADM);
select tests.expect_error(format('select public.admin_set_account_status(%L, ''suspended'', ''ab'')', :A), 'la suspensión exige un motivo');
select tests.expect_error(format('select public.admin_set_account_status(%L, ''suspended'', ''motivo valido'')', :ADM), 'un admin no puede suspenderse a sí mismo');
select tests.expect_error('select public.admin_set_account_status(''dddddddd-dddd-dddd-dddd-dddddddddddd'', ''suspended'', ''motivo valido'')', 'un admin no puede suspender a otro admin');
select tests.expect_error('select public.admin_set_account_status(gen_random_uuid(), ''suspended'', ''motivo valido'')', 'cuenta inexistente');
select tests.expect_error(format('select public.admin_set_account_status(%L, ''active'', ''motivo valido'')', :A), 'no se puede reactivar una cuenta ya activa');
select public.admin_set_account_status(:A, 'suspended', 'Reportes de uso indebido');
reset role;
select tests.assert((select account_status::text from public.profiles where id = :A) = 'suspended', 'la cuenta queda suspendida');
select tests.assert(public.get_public_profile(:'new_code', 'h-susp', 'mobile') is null, 'las fichas de una cuenta suspendida dejan de ser públicas');
select tests.login(:A);
select tests.expect_error('insert into public.animals (name, species_id) values (''Nuevo'', 1)', 'una cuenta suspendida no puede crear animales');
select tests.assert((select count(*) from public.animals) >= 1, 'la cuenta suspendida conserva sus datos');
reset role;
select tests.assert((select count(*) from public.admin_audit_log where action = 'account.suspend' and admin_id = :ADM and target_id = :A and detail ->> 'reason' = 'Reportes de uso indebido') = 1, 'la suspensión queda en la auditoría con su motivo');
select tests.login(:ADM);
select public.admin_set_account_status(:A, 'active', 'Revisado: era un error');
reset role;
select tests.assert((select account_status::text from public.profiles where id = :A) = 'active' and public.get_public_profile(:'new_code', 'h-react', 'mobile') is not null, 'al reactivar, la cuenta y sus fichas vuelven');
select tests.assert((select count(*) from public.admin_audit_log where action = 'account.reactivate' and admin_id = :ADM) = 1, 'la reactivación queda en la auditoría');

-- (e) Códigos QR
select id as qr_luna from public.qr_identifiers where public_code = :'new_code' \gset
select count(*) as n_scans_luna from public.scan_events where qr_id = :'qr_luna' \gset
select tests.login(:ADM);
select tests.assert((select scans_30d from public.admin_list_qr() where id = :'qr_luna') = :n_scans_luna and :n_scans_luna >= 1, 'admin ve la actividad de cada QR');
select tests.assert((select length(code_hint) from public.admin_list_qr() where id = :'qr_luna') < 10, 'el código se muestra enmascarado');
select tests.assert(not exists (select 1 from public.admin_list_qr() q where position(left(:'new_code', 8) in q.code_hint) > 0), 'el código completo nunca sale en el listado');
select tests.assert((select owner_name from public.admin_list_qr() where id = :'qr_luna') = 'Ana', 'se ve a qué cuenta pertenece');
select tests.assert((select count(*) from public.admin_list_qr('replaced')) = :n_qr_replaced, 'filtro por estado');
select tests.expect_error(format('select public.admin_suspend_qr(%L, ''ab'')', :'qr_luna'), 'suspender un QR exige motivo');
select public.admin_suspend_qr(:'qr_luna', 'Chapita publicada en redes');
select tests.expect_error(format('select public.admin_suspend_qr(%L, ''Otro motivo'')', :'qr_luna'), 'no se suspende dos veces');
reset role;
select tests.assert(public.get_public_profile(:'new_code', 'h-q1', 'mobile') is null, 'un QR suspendido deja de abrir la ficha');
select tests.assert((public.submit_shared_location(:'new_code', 'manual', null, null, null, 'Plaza Italia', 'h-q1') ->> 'reason') = 'not_found', 'un QR suspendido no recibe ubicaciones');
select tests.assert((select count(*) from public.admin_audit_log where action = 'qr.suspend' and target_id = :'qr_luna') = 1, 'la suspensión del QR queda en la auditoría');
-- El responsable puede obtener un código nuevo aunque el activo haya sido suspendido
select tests.login(:A);
select public.replace_my_qr(:'luna', 'tras suspensión') as code2 \gset
reset role;
select id as qr2 from public.qr_identifiers where public_code = :'code2' \gset
select tests.assert(:'code2' <> :'new_code' and public.get_public_profile(:'code2', 'h-q2', 'mobile') is not null, 'el responsable genera un QR nuevo y funciona');
select tests.login(:ADM);
select tests.expect_error(format('select public.admin_restore_qr(%L, ''Falsa alarma'')', :'qr_luna'), 'no se restaura si el animal ya tiene otro QR activo');
select public.admin_suspend_qr(:'qr2', 'Prueba de restauración');
select public.admin_restore_qr(:'qr_luna', 'Falsa alarma');
select tests.expect_error(format('select public.admin_restore_qr(%L, ''Otra vez'')', :'qr_luna'), 'no se restaura un QR que ya está activo');
reset role;
select tests.assert(public.get_public_profile(:'new_code', 'h-q3', 'mobile') is not null, 'un QR restaurado vuelve a abrir la ficha');
select tests.assert((select count(*) from public.admin_audit_log where action = 'qr.restore' and target_id = :'qr_luna') = 1, 'la restauración queda en la auditoría');

-- (f) Soporte
select id as t1 from public.support_tickets where subject = 'Consulta QR' \gset
select tests.login(:ADM);
select tests.assert((select user_email from public.admin_list_tickets() where id = :'t1') = 'a@test.local', 'admin ve quién escribió el ticket');
select tests.assert((select count(*) from public.admin_list_tickets('closed')) = 0, 'filtro de tickets por estado');
select public.admin_update_ticket(:'t1', 'in_progress', '  Estamos revisándolo.  ');
reset role;
select tests.assert((select status::text || '|' || admin_note from public.support_tickets where id = :'t1') = 'in_progress|Estamos revisándolo.', 'el ticket guarda estado y respuesta');
select tests.login(:A);
select tests.assert((select admin_note from public.support_tickets where id = :'t1') = 'Estamos revisándolo.', 'la persona ve la respuesta en su ticket');
reset role;
select tests.login(:ADM);
select public.admin_update_ticket(:'t1', 'closed', null);
select tests.expect_error('select public.admin_update_ticket(gen_random_uuid(), ''closed'', null)', 'ticket inexistente');
select tests.expect_error(format('select public.admin_update_ticket(%L, ''closed'', repeat(''x'', 2001))', :'t1'), 'respuesta demasiado larga');
reset role;
select tests.assert((select status::text || '|' || admin_note from public.support_tickets where id = :'t1') = 'closed|Estamos revisándolo.', 'cerrar sin respuesta nueva conserva la anterior');
select tests.assert((select count(*) from public.admin_audit_log where action = 'ticket.update' and target_id = :'t1') = 2, 'cada cambio de ticket queda en la auditoría');

-- (g) Auditoría
select tests.login(:ADM);
select tests.assert((select count(*) from public.admin_list_audit()) >= 7, 'admin consulta la auditoría');
select tests.assert((select count(*) from public.admin_list_audit('account.suspend')) = 1, 'filtro por tipo de acción');
select tests.assert((select admin_email from public.admin_list_audit('account.suspend')) = 'admin@test.local', 'la auditoría muestra qué admin actuó');
select tests.assert((select id from public.admin_list_audit(null, 1, 0)) = (select max(id) from public.admin_audit_log), 'orden: lo más reciente primero');
reset role;

-- (h) Parámetros
select tests.login(:ADM);
select public.admin_update_setting('max_photos_per_animal', '8'::jsonb);
select tests.expect_error('select public.admin_update_setting(''max_photos_per_animal'', ''0''::jsonb)', 'parámetro por debajo del mínimo');
select tests.expect_error('select public.admin_update_setting(''max_photos_per_animal'', ''21''::jsonb)', 'parámetro por encima del máximo');
select tests.expect_error('select public.admin_update_setting(''max_photos_per_animal'', ''"abc"''::jsonb)', 'parámetro de texto rechazado');
select tests.expect_error('select public.admin_update_setting(''max_photos_per_animal'', ''true''::jsonb)', 'parámetro booleano rechazado');
select tests.expect_error('select public.admin_update_setting(''max_photos_per_animal'', ''1.5''::jsonb)', 'parámetro decimal rechazado');
select tests.expect_error('select public.admin_update_setting(''max_photos_per_animal'', ''-3''::jsonb)', 'parámetro negativo rechazado');
select tests.expect_error('select public.admin_update_setting(''max_photos_per_animal'', ''1000000''::jsonb)', 'parámetro enorme rechazado');
select tests.expect_error('select public.admin_update_setting(''clave_inventada'', ''5''::jsonb)', 'clave desconocida rechazada');
reset role;
select tests.assert(public.get_setting_int('max_photos_per_animal', 6) = 8, 'el parámetro se aplica en el sistema');
select tests.assert((select (detail ->> 'from') || '>' || (detail ->> 'to') from public.admin_audit_log where action = 'setting.update' and target_id = 'max_photos_per_animal') = '6>8', 'la auditoría guarda el valor anterior y el nuevo');
select tests.assert((select updated_by from public.app_settings where key = 'max_photos_per_animal') = :ADM, 'se registra quién cambió el parámetro');
select tests.login(:ADM);
select public.admin_update_setting('max_photos_per_animal', '6'::jsonb);
reset role;

-- (i) Errores del sistema
select tests.login(:ADM);
select tests.assert((select count(*) from public.error_logs) >= 3, 'admin consulta los errores del sistema');
reset role;
select tests.login(:A);
select tests.assert((select count(*) from public.error_logs) = 0, 'un usuario común no ve los errores del sistema');
reset role;
select public.purge_expired_data();
select tests.assert((select count(*) from public.error_logs where message = 'error viejo') = 0 and (select count(*) from public.error_logs where message = 'prueba uno') = 1, 'la purga elimina errores vencidos y conserva los recientes');


\echo '--- 10d. Guía de servicios ---'
create function tests.ad(p_name text, p_cat text, p_city text, p_prov text, p_cp text, p_days integer, p_extra jsonb default '{}'::jsonb)
returns jsonb language sql as $$
  select jsonb_build_object('business_name', p_name, 'category', p_cat, 'address', 'Calle Falsa 123', 'city', p_city,
    'province', p_prov, 'postal_code', p_cp, 'phone_e164', '+5493415551234', 'whatsapp', true,
    'valid_until', ((now() at time zone 'America/Argentina/Buenos_Aires')::date + p_days)::text) || p_extra
$$;
select gen_random_uuid() as ad1 \gset
select gen_random_uuid() as ad2 \gset
select gen_random_uuid() as ad3 \gset
select gen_random_uuid() as ad4 \gset
select gen_random_uuid() as ad5 \gset
select gen_random_uuid() as ad6 \gset
select gen_random_uuid() as adx \gset

-- Permisos: ni visitantes ni usuarios leen la tabla ni ejecutan las funciones públicas
select tests.assert(not has_table_privilege('anon', 'public.directory_ads', 'select') and not has_table_privilege('authenticated', 'public.directory_ads', 'select'), 'directory_ads inaccesible por tabla para visitantes y usuarios');
select tests.assert(not has_function_privilege('anon', 'public.directory_search(text,text,text,text,text,integer,integer)', 'execute') and not has_function_privilege('authenticated', 'public.directory_search(text,text,text,text,text,integer,integer)', 'execute'), 'directory_search solo para service_role');
select tests.assert(not has_function_privilege('authenticated', 'public.directory_suggest(text)', 'execute') and not has_function_privilege('authenticated', 'public.directory_facets()', 'execute'), 'directory_suggest y directory_facets solo para service_role');
select tests.assert(has_function_privilege('service_role', 'public.directory_search(text,text,text,text,text,integer,integer)', 'execute'), 'service_role ejecuta directory_search');
select tests.login(:A);
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Intruso', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30)::text), 'un usuario común no puede crear avisos');
select tests.expect_error('select * from public.admin_list_ads()', 'un usuario común no lista avisos');
select tests.expect_error('select public.admin_delete_ad(gen_random_uuid())', 'un usuario común no borra avisos');
select tests.expect_error('select public.admin_directory_summary()', 'un usuario común no ve el resumen de la guía');
select tests.expect_error('select * from public.directory_ads', 'un usuario común no lee la tabla de avisos');
reset role;

-- Validaciones (cada una debe rechazarse)
select tests.login(:ADM);
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('X', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30)::text), 'nombre demasiado corto');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'inexistente', 'Rosario', 'Santa Fe', '2000', 30)::text), 'categoría inexistente');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'chapitas', 'Rosario', 'Atlantis', '2000', 30)::text), 'provincia fuera de la lista');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '20000', 30)::text), 'código postal de 5 dígitos rechazado (solo el corto)');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', 'abcd', 30)::text), 'código postal no numérico rechazado');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30, '{"phone_e164":"1234"}')::text), 'teléfono sin formato internacional rechazado');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30, '{"website":"http://inseguro.com"}')::text), 'sitio web sin https rechazado');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30, '{"website":"javascript:alert(1)"}')::text), 'sitio web con esquema peligroso rechazado');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30, '{"latitude":-32.9}')::text), 'latitud sin longitud rechazada');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30, '{"latitude":120,"longitude":0}')::text), 'coordenadas fuera de rango rechazadas');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30, '{"latitude":"abc","longitude":"def"}')::text), 'coordenadas de texto rechazadas');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', (tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30) || '{"valid_until":"2026-02-31"}')::text), 'fecha de vigencia inexistente rechazada');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', (tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30) - 'valid_until')::text), 'la vigencia es obligatoria');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', (tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30) || '{"valid_until":"2099-01-01"}')::text), 'vigencia absurdamente lejana rechazada');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30, '{"logo_path":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/x.webp"}')::text), 'el logo debe estar en la carpeta del propio aviso');
select tests.expect_error(format('select public.admin_save_ad(%L, %L::jsonb)', :'adx', tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30, jsonb_build_object('description', repeat('x', 301)))::text), 'descripción demasiado larga rechazada');
select tests.expect_error(format('select public.admin_save_ad(null, %L::jsonb)', tests.ad('Nombre', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30)::text), 'identificador nulo rechazado');
reset role;
select tests.assert((select count(*) from public.directory_ads) = 0, 'ningún aviso inválido llegó a guardarse');

-- Alta de avisos (como administrador)
select tests.login(:ADM);
select public.admin_save_ad(:'ad1', tests.ad('Grabados Rosario', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30, '{"latitude":-32.9442,"longitude":-60.6505,"website":"https://grabados.example.com","admin_note":"Pagó por transferencia 05/12","description":"Grabado láser de chapitas","services":"Chapitas, medallas"}'));
select public.admin_save_ad(:'ad2', tests.ad('Forrajería El Campo', 'forrajeria', 'Rosario', 'Santa Fe', '2002', 30));
select public.admin_save_ad(:'ad3', tests.ad('Chapas Litoral', 'chapitas', 'Paraná', 'Entre Ríos', '3100', 30, '{"ships_nationwide":true}'));
select public.admin_save_ad(:'ad4', tests.ad('Peluquería Canina Sol', 'peluqueria', 'Santa Fe', 'Santa Fe', '3000', 3));
select public.admin_save_ad(:'ad5', tests.ad('Grabados Córdoba', 'chapitas', 'Córdoba', 'Córdoba', '5000', -1));
select public.admin_save_ad(:'ad6', tests.ad('Aviso Pausado', 'otros', 'Rosario', 'Santa Fe', '2000', 30, '{"active":false}'));
reset role;
select tests.assert((select count(*) from public.directory_ads) = 6, 'se crean los 6 avisos válidos');
select tests.assert((select city_norm from public.directory_ads where id = :'ad3') = 'parana', 'la ciudad se normaliza (sin tildes, minúsculas)');

-- Búsqueda pública (la ejecuta service_role vía Edge Function)
select public.directory_search(null, null, null, null, 'semilla', 20, 0)::text as r_all \gset
select tests.assert(((:'r_all')::jsonb ->> 'total')::int = 4, 'sin filtros: solo avisos vigentes y activos (no el vencido ni el pausado)');
select tests.assert(:'r_all' not like '%Córdoba%' and :'r_all' not like '%Pausado%', 'vencidos y pausados no se publican');
select tests.assert(:'r_all' not like '%transferencia%' and not ((:'r_all')::jsonb -> 'items' -> 0 ?| array['admin_note', 'valid_until', 'active', 'created_by', 'city_norm', 'updated_at']), 'la nota interna, la vigencia y el estado de pago nunca salen');
select tests.assert((:'r_all')::jsonb #>> '{items,0,phone}' like '+%' and (select bool_and(i ->> 'category_name' is not null) from jsonb_array_elements((:'r_all')::jsonb -> 'items') i), 'cada aviso trae teléfono y nombre de categoría');

select public.directory_search('Santa Fe', null, null, null, 's', 20, 0)::text as r_sf \gset
select tests.assert(((:'r_sf')::jsonb ->> 'total')::int = 4, 'provincia: 3 locales + 1 que envía a todo el país');
select tests.assert((:'r_sf')::jsonb #>> '{items,-1,id}' = :'ad3' and (:'r_sf')::jsonb #>> '{items,-1,local}' = 'false', 'los que envían a todo el país van después de los locales y se marcan');
select tests.assert((select bool_and((i ->> 'local')::boolean) from jsonb_array_elements((:'r_sf')::jsonb -> 'items') i where i ->> 'id' <> :'ad3'), 'los primeros son los locales');
select tests.assert(((public.directory_search(null, 'rosa', null, null, 's', 20, 0))::jsonb ->> 'total')::int = 3, 'ciudad por prefijo y sin distinguir mayúsculas: 2 de Rosario + 1 nacional');
select tests.assert((public.directory_search(null, 'PARANA', null, null, 's', 20, 0)::jsonb #>> '{items,0,name}') = 'Chapas Litoral', 'sin tildes: "PARANA" encuentra Paraná');
select tests.assert(((public.directory_search(null, null, '2000', null, 's', 20, 0))::jsonb ->> 'total')::int = 2, 'código postal: 1 local + 1 nacional');
select tests.assert(((public.directory_search(null, null, 'CP 2002', null, 's', 20, 0))::jsonb ->> 'total')::int = 2, 'el código postal tolera texto alrededor');
select tests.assert(((public.directory_search('Santa Fe', null, null, 'forrajeria', 's', 20, 0))::jsonb ->> 'total')::int = 1, 'categoría + provincia');
select tests.assert(((public.directory_search(null, null, null, 'forrajeria', 's', 20, 0))::jsonb ->> 'total')::int = 1, 'solo categoría');
select tests.assert(((public.directory_search(null, '%', null, null, 's', 20, 0))::jsonb ->> 'total')::int = 1 and (public.directory_search(null, '%', null, null, 's', 20, 0))::jsonb #>> '{items,0,id}' = :'ad3', 'los comodines escritos por la persona no listan todo (solo queda el nacional)');
select tests.assert(((public.directory_search(null, null, null, null, 's', 1, 1))::jsonb ->> 'total')::int = 4 and jsonb_array_length((public.directory_search(null, null, null, null, 's', 1, 1))::jsonb -> 'items') = 1, 'paginación: total completo y una sola página');
select tests.assert(jsonb_array_length((public.directory_search(null, null, null, null, 's', 9999, 0))::jsonb -> 'items') = 4 and jsonb_array_length((public.directory_search(null, null, null, null, 's', -5, -3))::jsonb -> 'items') = 1, 'límites de página saneados');
select tests.assert((public.directory_search(null, null, null, null, 'a', 20, 0)::jsonb -> 'items') = (public.directory_search(null, null, null, null, 'a', 20, 0)::jsonb -> 'items'), 'misma semilla, mismo orden');
select tests.assert(exists (select 1 from generate_series(1, 30) g where (public.directory_search(null, null, null, null, 'x' || g, 20, 0)::jsonb #>> '{items,0,id}') <> (public.directory_search(null, null, null, null, 'y', 20, 0)::jsonb #>> '{items,0,id}')), 'semillas distintas rotan el orden');

-- Sugerencias mientras se escribe (solo lugares con avisos vigentes)
select tests.assert((public.directory_suggest('rosa')::jsonb) @> '[{"kind":"city","city":"Rosario","province":"Santa Fe","count":2}]'::jsonb, 'sugiere "Rosario" al escribir "rosa" (con cantidad, sin contar el aviso pausado)');
select tests.assert((public.directory_suggest('santa')::jsonb) @> '[{"kind":"province","province":"Santa Fe"}]'::jsonb and (public.directory_suggest('santa')::jsonb) @> '[{"kind":"city","city":"Santa Fe"}]'::jsonb and (public.directory_suggest('santa')::jsonb #>> '{0,kind}') = 'province', '"santa" sugiere la provincia (primero) y la ciudad de Santa Fe');
select tests.assert((public.directory_suggest('ent')::jsonb) @> '[{"kind":"province","province":"Entre Ríos"}]'::jsonb, 'sugiere provincias con tilde al escribir sin ella');
select tests.assert((public.directory_suggest('parana')::jsonb) @> '[{"kind":"city","city":"Paraná"}]'::jsonb, '"parana" sugiere Paraná');
select tests.assert(public.directory_suggest('cordoba')::jsonb = '[]'::jsonb, 'no sugiere lugares cuyo único aviso está vencido');
select tests.assert((public.directory_suggest('20')::jsonb) @> '[{"kind":"postal","postal":"2000","count":1},{"kind":"postal","postal":"2002","count":1}]'::jsonb, 'sugiere códigos postales con avisos vigentes');
select tests.assert(public.directory_suggest('r')::jsonb = '[]'::jsonb and public.directory_suggest('')::jsonb = '[]'::jsonb and public.directory_suggest(null)::jsonb = '[]'::jsonb, 'con menos de 2 caracteres no sugiere');
select tests.assert(public.directory_suggest('%%')::jsonb = '[]'::jsonb and public.directory_suggest(repeat('a', 41))::jsonb = '[]'::jsonb, 'comodines y textos enormes no sugieren nada');

-- Filtros disponibles
select public.directory_facets()::text as facets \gset
select tests.assert(((:'facets')::jsonb ->> 'total')::int = 4, 'facetas: total de avisos vigentes');
select tests.assert((:'facets')::jsonb -> 'provinces' = '[{"name":"Entre Ríos","count":1},{"name":"Santa Fe","count":3}]'::jsonb, 'facetas: solo provincias con avisos vigentes');
select tests.assert((select (c ->> 'count')::int from jsonb_array_elements((:'facets')::jsonb -> 'categories') c where c ->> 'slug' = 'chapitas') = 2, 'facetas: cantidad por categoría (el vencido no cuenta)');

-- Administración de avisos
select tests.login(:ADM);
select tests.assert((select count(*) from public.admin_list_ads()) = 6, 'admin lista todos los avisos');
select tests.assert((select count(*) from public.admin_list_ads('active')) = 4 and (select count(*) from public.admin_list_ads('expiring')) = 1 and (select count(*) from public.admin_list_ads('expired')) = 1 and (select count(*) from public.admin_list_ads('paused')) = 1, 'filtro por estado: vigentes, por vencer, vencidos y pausados');
select tests.assert((select days_left from public.admin_list_ads() where id = :'ad4') = 3, 'se informa cuántos días le quedan a cada aviso');
select tests.assert((select count(*) from public.admin_list_ads(null, 'chapitas')) = 3 and (select count(*) from public.admin_list_ads(null, null, 'CORDOBA')) = 1, 'filtro por categoría y búsqueda sin tildes');
select tests.assert((select admin_note from public.admin_list_ads() where id = :'ad1') like 'Pagó%', 'admin sí ve la nota interna');
select tests.assert((public.admin_directory_summary()) = '{"live":4,"expiring_7d":1,"expired":1,"paused":1}'::jsonb, 'resumen: vigentes, por vencer, vencidos y pausados');
-- pausar, reactivar, mover de ciudad y renovar
select public.admin_save_ad(:'ad1', tests.ad('Grabados Rosario', 'chapitas', 'Rosario', 'Santa Fe', '2000', 30, '{"active":false}'));
reset role;
select tests.assert(((public.directory_search(null, null, null, null, 's', 20, 0))::jsonb ->> 'total')::int = 3, 'un aviso pausado deja de publicarse al instante');
select tests.login(:ADM);
select public.admin_save_ad(:'ad1', tests.ad('Grabados Rosario', 'chapitas', 'Funes', 'Santa Fe', '2000', 30, ('{"logo_path":"' || :'ad1' || '/logo.webp"}')::jsonb));
select public.admin_save_ad(:'ad5', tests.ad('Grabados Córdoba', 'chapitas', 'Córdoba', 'Córdoba', '5000', 30));
reset role;
select tests.assert(((public.directory_search(null, null, null, null, 's', 20, 0))::jsonb ->> 'total')::int = 5, 'reactivar y renovar vigencia vuelve a publicar');
select tests.assert((public.directory_suggest('fun')::jsonb) @> '[{"kind":"city","city":"Funes"}]'::jsonb and (public.directory_suggest('cordoba')::jsonb) @> '[{"kind":"city","city":"Córdoba"}]'::jsonb, 'las sugerencias se actualizan al cambiar la ciudad o renovar');
select tests.assert((public.directory_search('Santa Fe', 'funes', null, null, 's', 20, 0)::jsonb #>> '{items,0,logo_path}') = :'ad1' || '/logo.webp', 'el logo viaja con el aviso');

-- Logos: solo administradores escriben en el bucket
select tests.assert((select public from storage.buckets where id = 'ad-logos') = true, 'el bucket de logos es de lectura pública');
select tests.login(:ADM);
insert into storage.objects (bucket_id, name) values ('ad-logos', :'ad1' || '/logo.webp');
reset role;
select tests.login(:A);
select tests.expect_error(format('insert into storage.objects (bucket_id, name) values (''ad-logos'', %L)', :'ad1' || '/falso.webp'), 'un usuario común no sube logos');
select tests.expect_rows(format('delete from storage.objects where name = %L', :'ad1' || '/logo.webp'), 0, 'un usuario común no borra logos');
reset role;
set local role anon;
select tests.expect_error(format('insert into storage.objects (bucket_id, name) values (''ad-logos'', %L)', :'ad1' || '/falso.webp'), 'un visitante no sube logos');
reset role;

-- Borrado y auditoría
select tests.login(:ADM);
select tests.assert(public.admin_delete_ad(:'ad6') is null, 'borrar devuelve la ruta del logo (vacía si no tenía)');
select tests.assert(public.admin_delete_ad(:'ad1') = :'ad1' || '/logo.webp', 'borrar devuelve la ruta del logo para eliminar el archivo');
select tests.expect_error(format('select public.admin_delete_ad(%L)', :'ad6'), 'borrar un aviso inexistente da error');
reset role;
select tests.assert((select count(*) from public.admin_audit_log where action = 'ad.create') = 6, 'cada alta queda en la auditoría');
select tests.assert((select count(*) from public.admin_audit_log where action = 'ad.update') = 3 and (select count(*) from public.admin_audit_log where action = 'ad.delete') = 2, 'ediciones y bajas quedan en la auditoría');
select tests.assert(not exists (select 1 from public.admin_audit_log where action like 'ad.%' and (detail ? 'admin_note' or detail::text like '%transferencia%')), 'la nota interna nunca se copia a la auditoría');

\echo '--- 11. Almacenamiento ---'
select tests.login(:A);
insert into storage.objects (bucket_id, name) values ('animal-photos', :A || '/' || :'luna' || '/principal.webp');
select tests.expect_error(format('insert into storage.objects (bucket_id, name) values (''animal-photos'', %L)', :B || '/' || :'rex' || '/x.webp'), 'A no sube archivos a la carpeta de B');
select tests.expect_error(format('insert into storage.objects (bucket_id, name) values (''animal-photos'', %L)', :A || '/' || :'rex' || '/x.webp'), 'A no sube archivos a un animal ajeno');
select tests.expect_error(format('insert into storage.objects (bucket_id, name) values (''animal-photos'', %L)', :A || '/principal.webp'), 'ruta sin carpeta de animal rechazada');
select tests.assert((select count(*) from storage.objects where bucket_id = 'animal-photos') = 1, 'A ve sus fotos (y solo las suyas)');
reset role;
select tests.login(:B);
select tests.assert((select count(*) from storage.objects where bucket_id = 'animal-photos') = 0, 'B no ve fotos de A');
select tests.expect_rows(format('delete from storage.objects where name like %L', :A || '%'), 0, 'B no borra archivos de A');
reset role;

\echo '--- 12. Límites anti-abuso ---'
update public.app_settings set value = '2' where key = 'max_animals_per_user';
select tests.login(:A);
insert into public.animals (name, species_id) values ('Segundo', 1);
select tests.expect_error('insert into public.animals (name, species_id) values (''Tercero'', 1)', 'límite de animales por cuenta');
reset role;

\echo '--- 13. Eliminación en cascada y retención ---'
insert into public.scan_events (qr_id, animal_id, scanned_at, abuse_hash)
  select id, animal_id, now() - interval '200 days', 'h' from public.qr_identifiers where animal_id = :'luna' limit 1;
insert into public.scan_events (qr_id, animal_id, abuse_hash)
  select id, animal_id, 'h' from public.qr_identifiers where animal_id = :'luna' and status = 'active';
select public.purge_expired_data();
select tests.assert((select count(*) from public.scan_events where abuse_hash = 'h') = 1, 'purge elimina escaneos vencidos y conserva los recientes');
select tests.login(:A);
select tests.expect_rows(format('delete from public.animals where id = %L', :'luna'), 1, 'A elimina su animal');
reset role;
select tests.assert((select count(*) from public.qr_identifiers where animal_id = :'luna') = 0, 'cascada: se eliminan los QR');
select tests.assert((select count(*) from public.animal_health where animal_id = :'luna') = 0, 'cascada: se elimina la salud');
select tests.assert((select count(*) from public.animal_status_history where animal_id = :'luna') = 0, 'cascada: se elimina el historial');
select tests.assert((select count(*) from public.shared_locations where animal_id = :'luna') = 0, 'cascada: se eliminan las ubicaciones');
select tests.assert((select count(*) from public.animal_public_phones where animal_id = :'luna') = 0, 'cascada: se eliminan los teléfonos publicados');

\echo '=== TODAS LAS PRUEBAS PASARON ==='
rollback;
