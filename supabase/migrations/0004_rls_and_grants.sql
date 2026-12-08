-- =====================================================================
-- 0004 · Row Level Security y permisos
-- Principios:
--   * anon NO tiene acceso a ninguna tabla ni función. La ficha pública se
--     servirá (Etapa 4) mediante una Edge Function con lista blanca de campos.
--   * authenticated solo ve/modifica lo suyo y solo en las columnas concedidas.
--   * Los administradores leen lo mínimo; las escrituras admin irán por RPC auditadas (Etapa 5).
-- =====================================================================

-- ---------- Activar RLS en todas las tablas ----------
alter table public.profiles              enable row level security;
alter table public.user_roles            enable row level security;
alter table public.species               enable row level security;
alter table public.animals               enable row level security;
alter table public.animal_photos         enable row level security;
alter table public.animal_health         enable row level security;
alter table public.contact_phones        enable row level security;
alter table public.animal_public_phones  enable row level security;
alter table public.qr_identifiers        enable row level security;
alter table public.animal_status_history enable row level security;
alter table public.scan_events           enable row level security;
alter table public.shared_locations      enable row level security;
alter table public.notifications         enable row level security;
alter table public.support_tickets       enable row level security;
alter table public.admin_audit_log       enable row level security;
alter table public.app_settings          enable row level security;
alter table public.error_logs            enable row level security;

-- ---------- Permisos base: partir de cero ----------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- service_role (solo Edge Functions / backend) conserva acceso total
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- ---------- profiles ----------
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

-- ---------- user_roles (solo lectura de los propios roles) ----------
create policy user_roles_select_own on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));
grant select on public.user_roles to authenticated;

-- ---------- species ----------
create policy species_select on public.species for select to authenticated using (true);
grant select on public.species to authenticated;

-- ---------- animals ----------
create policy animals_select_own on public.animals for select to authenticated
  using (owner_id = (select auth.uid()));
create policy animals_insert_own on public.animals for insert to authenticated
  with check (owner_id = (select auth.uid()) and public.account_is_active());
create policy animals_update_own on public.animals for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and public.account_is_active());
create policy animals_delete_own on public.animals for delete to authenticated
  using (owner_id = (select auth.uid()));
grant select, delete on public.animals to authenticated;
grant insert (name, species_id, breed, sex, birth_date, approx_age_months, color, size,
              approx_weight_kg, physical_traits, distinguishing_marks, microchip_number, status)
  on public.animals to authenticated;
grant update (name, species_id, breed, sex, birth_date, approx_age_months, color, size,
              approx_weight_kg, physical_traits, distinguishing_marks, microchip_number, status)
  on public.animals to authenticated;

-- ---------- animal_photos ----------
create policy animal_photos_select_own on public.animal_photos for select to authenticated
  using (public.owns_animal(animal_id));
create policy animal_photos_insert_own on public.animal_photos for insert to authenticated
  with check (public.owns_animal(animal_id) and public.account_is_active()
              and split_part(storage_path, '/', 1) = (select auth.uid())::text);
create policy animal_photos_update_own on public.animal_photos for update to authenticated
  using (public.owns_animal(animal_id))
  with check (public.owns_animal(animal_id) and public.account_is_active());
create policy animal_photos_delete_own on public.animal_photos for delete to authenticated
  using (public.owns_animal(animal_id));
grant select, delete on public.animal_photos to authenticated;
grant insert (animal_id, storage_path, is_primary, sort_order) on public.animal_photos to authenticated;
grant update (is_primary, sort_order) on public.animal_photos to authenticated;

-- ---------- animal_health (la fila se crea sola con el animal) ----------
create policy animal_health_select_own on public.animal_health for select to authenticated
  using (public.owns_animal(animal_id));
create policy animal_health_update_own on public.animal_health for update to authenticated
  using (public.owns_animal(animal_id))
  with check (public.owns_animal(animal_id) and public.account_is_active());
grant select on public.animal_health to authenticated;
grant update (diseases, current_medication, medication_dosage, allergies, forbidden_foods,
              vision_issues, hearing_issues, disabilities, mobility_issues, special_care,
              handling_instructions, additional_notes, species_details, is_current)
  on public.animal_health to authenticated;

-- ---------- contact_phones ----------
create policy contact_phones_select_own on public.contact_phones for select to authenticated
  using (user_id = (select auth.uid()));
create policy contact_phones_insert_own on public.contact_phones for insert to authenticated
  with check (user_id = (select auth.uid()) and public.account_is_active());
create policy contact_phones_update_own on public.contact_phones for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.account_is_active());
create policy contact_phones_delete_own on public.contact_phones for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, delete on public.contact_phones to authenticated;
grant insert (kind, label, phone_e164, is_whatsapp) on public.contact_phones to authenticated;
grant update (kind, label, phone_e164, is_whatsapp) on public.contact_phones to authenticated;

-- ---------- animal_public_phones ----------
create policy animal_public_phones_select_own on public.animal_public_phones for select to authenticated
  using (owner_id = (select auth.uid()));
create policy animal_public_phones_insert_own on public.animal_public_phones for insert to authenticated
  with check (owner_id = (select auth.uid()) and public.account_is_active());
create policy animal_public_phones_update_own on public.animal_public_phones for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and public.account_is_active());
create policy animal_public_phones_delete_own on public.animal_public_phones for delete to authenticated
  using (owner_id = (select auth.uid()));
grant select, delete on public.animal_public_phones to authenticated;
grant insert (animal_id, phone_id, sort_order) on public.animal_public_phones to authenticated;
grant update (sort_order) on public.animal_public_phones to authenticated;

-- ---------- qr_identifiers (solo lectura; se gestionan con triggers y RPC) ----------
create policy qr_identifiers_select on public.qr_identifiers for select to authenticated
  using (public.owns_animal(animal_id) or public.is_admin());
grant select on public.qr_identifiers to authenticated;

-- ---------- animal_status_history / scan_events (solo lectura del dueño) ----------
create policy status_history_select_own on public.animal_status_history for select to authenticated
  using (public.owns_animal(animal_id));
grant select on public.animal_status_history to authenticated;

create policy scan_events_select_own on public.scan_events for select to authenticated
  using (public.owns_animal(animal_id));
grant select on public.scan_events to authenticated;

-- ---------- shared_locations (las inserta solo el backend de la ficha pública) ----------
create policy shared_locations_select_own on public.shared_locations for select to authenticated
  using (public.owns_animal(animal_id));
create policy shared_locations_update_own on public.shared_locations for update to authenticated
  using (public.owns_animal(animal_id)) with check (public.owns_animal(animal_id));
create policy shared_locations_delete_own on public.shared_locations for delete to authenticated
  using (public.owns_animal(animal_id));
grant select, delete on public.shared_locations to authenticated;
grant update (read_at) on public.shared_locations to authenticated;

-- ---------- notifications ----------
create policy notifications_select_own on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notifications_delete_own on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------- support_tickets ----------
create policy support_tickets_select on public.support_tickets for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());
create policy support_tickets_insert_own on public.support_tickets for insert to authenticated
  with check (user_id = (select auth.uid()) and public.account_is_active());
grant select on public.support_tickets to authenticated;
grant insert (subject, message) on public.support_tickets to authenticated;

-- ---------- admin_audit_log / error_logs (lectura solo para administradores) ----------
create policy admin_audit_log_select on public.admin_audit_log for select to authenticated
  using (public.is_admin());
grant select on public.admin_audit_log to authenticated;

create policy error_logs_select on public.error_logs for select to authenticated
  using (public.is_admin());
grant select on public.error_logs to authenticated;

-- ---------- app_settings (límites no secretos, legibles por usuarios autenticados) ----------
create policy app_settings_select on public.app_settings for select to authenticated using (true);
grant select on public.app_settings to authenticated;

-- ---------- Funciones expuestas ----------
-- Las usadas dentro de políticas requieren EXECUTE para authenticated.
grant execute on function public.is_admin()            to authenticated;
grant execute on function public.account_is_active()   to authenticated;
grant execute on function public.owns_animal(uuid)     to authenticated;
grant execute on function public.replace_my_qr(uuid, text) to authenticated;
-- NOTA: toda función nueva en migraciones futuras debe revocarse de public/anon
-- y concederse explícitamente (el test de RLS lo verifica).
