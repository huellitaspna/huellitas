-- =====================================================================
-- 0008 · Etapa 5: administración
-- Principios:
--   * Toda acción administrativa pasa por una función que verifica el rol y deja registro en admin_audit_log.
--   * El administrador ve totales y datos de gestión, NUNCA fichas de animales, salud, teléfonos ni ubicaciones.
--   * Los códigos QR se muestran enmascarados: el administrador no puede reconstruir el acceso a una ficha.
--   * Contraseñas y credenciales no existen para esta capa (las gestiona Supabase Auth).
-- =====================================================================

-- ---------- El administrador ya no lee los QR por tabla (solo el dueño); usa funciones con código enmascarado ----------
drop policy qr_identifiers_select on public.qr_identifiers;
create policy qr_identifiers_select on public.qr_identifiers for select to authenticated
  using (public.owns_animal(animal_id));

-- ---------- Índices para las métricas ----------
create index if not exists animals_created_idx        on public.animals (created_at);
create index if not exists profiles_created_idx       on public.profiles (created_at);
create index if not exists status_history_time_idx    on public.animal_status_history (changed_at);

-- ---------- Retención de errores ----------
insert into public.app_settings (key, value, description) values
  ('error_retention_days', '90', 'Días que se conservan los registros de errores')
on conflict (key) do nothing;

create or replace function public.purge_expired_data()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.scan_events
   where scanned_at < now() - make_interval(days => public.get_setting_int('scan_retention_days', 90));
  delete from public.shared_locations
   where shared_at < now() - make_interval(days => public.get_setting_int('location_retention_days', 180));
  delete from public.error_logs
   where occurred_at < now() - make_interval(days => public.get_setting_int('error_retention_days', 90));
  delete from public.rate_limits where window_start < now() - interval '2 days';
end
$$;

-- ---------- Ayudantes internos (no expuestos a ningún rol) ----------
create function public.require_admin()
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
end
$$;

create function public.log_admin_action(p_action text, p_target_type text, p_target_id text, p_detail jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = ''
as $$
  insert into public.admin_audit_log (admin_id, action, target_type, target_id, detail)
  values ((select auth.uid()), p_action, p_target_type, p_target_id, coalesce(p_detail, '{}'::jsonb));
$$;

-- ---------- Métricas: solo totales ----------
create function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_result jsonb;
  v_series jsonb;
begin
  perform public.require_admin();

  with days as (select generate_series(current_date - 29, current_date, interval '1 day')::date as d)
  select jsonb_build_object(
    'days',          jsonb_agg(d order by d),
    'new_animals',   jsonb_agg((select count(*) from public.animals a where a.created_at::date = d) order by d),
    'lost_declared', jsonb_agg((select count(*) from public.animal_status_history h where h.new_status = 'lost' and h.changed_at::date = d) order by d),
    'scans',         jsonb_agg((select count(*) from public.scan_events s where s.scanned_at::date = d) order by d))
  into v_series
  from days;

  select jsonb_build_object(
    'generated_at', now(),
    'users', jsonb_build_object(
      'total',     (select count(*) from public.profiles),
      'new_7d',    (select count(*) from public.profiles where created_at > now() - interval '7 days'),
      'new_30d',   (select count(*) from public.profiles where created_at > now() - interval '30 days'),
      'suspended', (select count(*) from public.profiles where account_status = 'suspended')),
    'animals', jsonb_build_object(
      'total',   (select count(*) from public.animals),
      'new_7d',  (select count(*) from public.animals where created_at > now() - interval '7 days'),
      'new_30d', (select count(*) from public.animals where created_at > now() - interval '30 days'),
      'by_status', (select coalesce(jsonb_object_agg(t.status, t.n), '{}'::jsonb)
                      from (select a.status, count(*) as n from public.animals a group by a.status) t),
      'by_species', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name_es, 'count', t.n) order by t.n desc, t.name_es), '[]'::jsonb)
                       from (select sp.name_es, count(*) as n from public.animals a
                             join public.species sp on sp.id = a.species_id group by sp.name_es) t)),
    'lost', jsonb_build_object(
      'now',          (select count(*) from public.animals where status = 'lost'),
      'declared_7d',  (select count(*) from public.animal_status_history where new_status = 'lost' and changed_at > now() - interval '7 days'),
      'declared_30d', (select count(*) from public.animal_status_history where new_status = 'lost' and changed_at > now() - interval '30 days')),
    -- Declarado por el responsable al pasar de "perdido" a "activo" o "encontrado". No está verificado.
    'reunions_declared', jsonb_build_object(
      'd7',    (select count(*) from public.animal_status_history where old_status = 'lost' and new_status in ('active', 'found') and changed_at > now() - interval '7 days'),
      'd30',   (select count(*) from public.animal_status_history where old_status = 'lost' and new_status in ('active', 'found') and changed_at > now() - interval '30 days'),
      'total', (select count(*) from public.animal_status_history where old_status = 'lost' and new_status in ('active', 'found'))),
    'qr', jsonb_build_object(
      'active',    (select count(*) from public.qr_identifiers where status = 'active'),
      'replaced',  (select count(*) from public.qr_identifiers where status = 'replaced'),
      'suspended', (select count(*) from public.qr_identifiers where status = 'suspended')),
    'activity', jsonb_build_object(
      'scans_7d',      (select count(*) from public.scan_events where scanned_at > now() - interval '7 days'),
      'scans_30d',     (select count(*) from public.scan_events where scanned_at > now() - interval '30 days'),
      'locations_7d',  (select count(*) from public.shared_locations where shared_at > now() - interval '7 days'),
      'locations_30d', (select count(*) from public.shared_locations where shared_at > now() - interval '30 days')),
    'operations', jsonb_build_object(
      'open_tickets', (select count(*) from public.support_tickets where status <> 'closed'),
      'errors_24h',   (select count(*) from public.error_logs where occurred_at > now() - interval '24 hours'),
      'errors_7d',    (select count(*) from public.error_logs where occurred_at > now() - interval '7 days')),
    'series', v_series
  ) into v_result;

  return v_result;
end
$$;

-- ---------- Usuarios ----------
create function public.admin_list_users(p_search text default null, p_limit integer default 25, p_offset integer default 0)
returns table (
  id uuid, full_name text, email text, account_status public.account_status, is_admin boolean,
  animals_count bigint, created_at timestamptz, last_sign_in_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_like text;
begin
  perform public.require_admin();
  p_limit  := least(greatest(coalesce(p_limit, 25), 1), 100);
  p_offset := greatest(coalesce(p_offset, 0), 0);
  -- Se escapan los comodines para que buscar "%" no liste a todo el mundo.
  v_like := case when coalesce(btrim(p_search), '') = '' then null
                 else '%' || replace(replace(replace(btrim(p_search), '\', '\\'), '%', '\%'), '_', '\_') || '%' end;

  return query
  select p.id, p.full_name, u.email::text, p.account_status,
         exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin'),
         (select count(*) from public.animals a where a.owner_id = p.id),
         p.created_at, u.last_sign_in_at,
         count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  where v_like is null or p.full_name ilike v_like or u.email ilike v_like
  order by p.created_at desc, p.id
  limit p_limit offset p_offset;
end
$$;

create function public.admin_set_account_status(p_user_id uuid, p_status public.account_status, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_prev public.account_status;
begin
  perform public.require_admin();
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 300 then
    raise exception 'reason_required';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'cannot_target_self';
  end if;
  if exists (select 1 from public.user_roles where user_id = p_user_id and role = 'admin') then
    raise exception 'cannot_target_admin';
  end if;
  select account_status into v_prev from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'not_found';
  end if;
  if v_prev = p_status then
    raise exception 'invalid_state';
  end if;

  update public.profiles set account_status = p_status where id = p_user_id;
  perform public.log_admin_action(
    case p_status when 'suspended' then 'account.suspend' else 'account.reactivate' end,
    'user', p_user_id::text,
    jsonb_build_object('reason', btrim(p_reason), 'from', v_prev, 'to', p_status));
end
$$;

-- ---------- Códigos QR (código enmascarado) ----------
create function public.admin_list_qr(p_status public.qr_status default null, p_limit integer default 25, p_offset integer default 0)
returns table (
  id uuid, code_hint text, status public.qr_status, status_reason text, created_at timestamptz,
  suspended_at timestamptz, animal_status public.animal_status, species text, owner_id uuid,
  owner_name text, scans_30d bigint, locations_30d bigint, total_count bigint)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  p_limit  := least(greatest(coalesce(p_limit, 25), 1), 100);
  p_offset := greatest(coalesce(p_offset, 0), 0);

  return query
  with base as (
    select q.id as qid, left(q.public_code, 4) || '…' || right(q.public_code, 2) as hint,
           q.status as qstatus, q.status_reason as qreason, q.created_at as qcreated, q.suspended_at as qsusp,
           a.status as astatus, sp.name_es as sname, p.id as pid, p.full_name as pname,
           (select count(*) from public.scan_events s where s.qr_id = q.id and s.scanned_at > now() - interval '30 days') as scans,
           (select count(*) from public.shared_locations l where l.qr_id = q.id and l.shared_at > now() - interval '30 days') as locs
    from public.qr_identifiers q
    join public.animals  a  on a.id  = q.animal_id
    join public.species  sp on sp.id = a.species_id
    join public.profiles p  on p.id  = a.owner_id
    where p_status is null or q.status = p_status
  )
  select b.qid, b.hint, b.qstatus, b.qreason, b.qcreated, b.qsusp, b.astatus, b.sname, b.pid, b.pname,
         b.scans, b.locs, count(*) over ()
  from base b
  order by b.scans desc, b.qcreated desc, b.qid
  limit p_limit offset p_offset;
end
$$;

create function public.admin_suspend_qr(p_qr_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_animal uuid;
  v_status public.qr_status;
begin
  perform public.require_admin();
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'reason_required';
  end if;
  select animal_id, status into v_animal, v_status from public.qr_identifiers where id = p_qr_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_status <> 'active' then raise exception 'invalid_state'; end if;

  update public.qr_identifiers
     set status = 'suspended', suspended_at = now(), status_reason = btrim(p_reason)
   where id = p_qr_id;
  perform public.log_admin_action('qr.suspend', 'qr', p_qr_id::text,
    jsonb_build_object('reason', btrim(p_reason), 'animal_id', v_animal));
end
$$;

create function public.admin_restore_qr(p_qr_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_animal uuid;
  v_status public.qr_status;
begin
  perform public.require_admin();
  if p_reason is null or char_length(btrim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'reason_required';
  end if;
  select animal_id, status into v_animal, v_status from public.qr_identifiers where id = p_qr_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_status <> 'suspended' then raise exception 'invalid_state'; end if;
  -- Si el responsable ya generó un código nuevo, no puede haber dos activos.
  if exists (select 1 from public.qr_identifiers where animal_id = v_animal and status = 'active') then
    raise exception 'animal_has_active_qr';
  end if;

  update public.qr_identifiers
     set status = 'active', suspended_at = null, status_reason = null
   where id = p_qr_id;
  perform public.log_admin_action('qr.restore', 'qr', p_qr_id::text,
    jsonb_build_object('reason', btrim(p_reason), 'animal_id', v_animal));
end
$$;

-- ---------- Soporte ----------
create function public.admin_list_tickets(p_status public.ticket_status default null, p_limit integer default 25, p_offset integer default 0)
returns table (
  id uuid, user_id uuid, user_name text, user_email text, subject text, message text,
  status public.ticket_status, admin_note text, created_at timestamptz, updated_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  p_limit  := least(greatest(coalesce(p_limit, 25), 1), 100);
  p_offset := greatest(coalesce(p_offset, 0), 0);

  return query
  select t.id, t.user_id, p.full_name, u.email::text, t.subject, t.message, t.status, t.admin_note,
         t.created_at, t.updated_at, count(*) over ()
  from public.support_tickets t
  join public.profiles p on p.id = t.user_id
  join auth.users u on u.id = t.user_id
  where p_status is null or t.status = p_status
  order by case t.status when 'open' then 0 when 'in_progress' then 1 else 2 end, t.created_at desc, t.id
  limit p_limit offset p_offset;
end
$$;

-- p_note: respuesta que verá la persona en su panel. NULL = no cambiarla.
create function public.admin_update_ticket(p_ticket_id uuid, p_status public.ticket_status, p_note text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_prev public.ticket_status;
begin
  perform public.require_admin();
  if p_note is not null and char_length(p_note) > 2000 then raise exception 'invalid_value'; end if;
  select status into v_prev from public.support_tickets where id = p_ticket_id for update;
  if not found then raise exception 'not_found'; end if;

  update public.support_tickets
     set status = p_status,
         admin_note = case when p_note is null then admin_note else nullif(btrim(p_note), '') end
   where id = p_ticket_id;
  perform public.log_admin_action('ticket.update', 'ticket', p_ticket_id::text,
    jsonb_build_object('from', v_prev, 'to', p_status, 'note_changed', p_note is not null));
end
$$;

-- ---------- Auditoría ----------
create function public.admin_list_audit(p_action text default null, p_limit integer default 25, p_offset integer default 0)
returns table (
  id bigint, admin_id uuid, admin_email text, action text, target_type text, target_id text,
  detail jsonb, created_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  perform public.require_admin();
  p_limit  := least(greatest(coalesce(p_limit, 25), 1), 100);
  p_offset := greatest(coalesce(p_offset, 0), 0);

  return query
  select l.id, l.admin_id, u.email::text, l.action, l.target_type, l.target_id, l.detail, l.created_at, count(*) over ()
  from public.admin_audit_log l
  left join auth.users u on u.id = l.admin_id
  where p_action is null or p_action = '' or l.action = p_action
  order by l.id desc
  limit p_limit offset p_offset;
end
$$;

-- ---------- Parámetros generales ----------
create function public.admin_update_setting(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_old jsonb;
  v_new integer;
  v_min integer;
  v_max integer;
begin
  perform public.require_admin();
  select value into v_old from public.app_settings where key = p_key for update;
  if not found then raise exception 'unknown_setting'; end if;
  if jsonb_typeof(p_value) <> 'number' or (p_value #>> '{}') !~ '^[0-9]{1,6}$' then
    raise exception 'invalid_value';
  end if;
  v_new := (p_value #>> '{}')::integer;

  case p_key
    when 'max_animals_per_user'    then v_min := 1; v_max := 1000;
    when 'max_photos_per_animal'   then v_min := 1; v_max := 20;
    when 'max_phones_per_user'     then v_min := 1; v_max := 20;
    when 'max_open_tickets'        then v_min := 1; v_max := 50;
    when 'scan_retention_days'     then v_min := 7; v_max := 730;
    when 'location_retention_days' then v_min := 7; v_max := 730;
    when 'error_retention_days'    then v_min := 7; v_max := 365;
    else raise exception 'unknown_setting';
  end case;
  if v_new < v_min or v_new > v_max then raise exception 'invalid_value'; end if;

  update public.app_settings
     set value = to_jsonb(v_new), updated_at = now(), updated_by = (select auth.uid())
   where key = p_key;
  perform public.log_admin_action('setting.update', 'setting', p_key,
    jsonb_build_object('from', v_old, 'to', v_new));
end
$$;

-- ---------- Permisos ----------
revoke execute on function public.require_admin()                                               from public, anon, authenticated;
revoke execute on function public.log_admin_action(text, text, text, jsonb)                     from public, anon, authenticated;
revoke execute on function public.admin_stats()                                                 from public, anon, authenticated;
revoke execute on function public.admin_list_users(text, integer, integer)                      from public, anon, authenticated;
revoke execute on function public.admin_set_account_status(uuid, public.account_status, text)   from public, anon, authenticated;
revoke execute on function public.admin_list_qr(public.qr_status, integer, integer)             from public, anon, authenticated;
revoke execute on function public.admin_suspend_qr(uuid, text)                                  from public, anon, authenticated;
revoke execute on function public.admin_restore_qr(uuid, text)                                  from public, anon, authenticated;
revoke execute on function public.admin_list_tickets(public.ticket_status, integer, integer)    from public, anon, authenticated;
revoke execute on function public.admin_update_ticket(uuid, public.ticket_status, text)         from public, anon, authenticated;
revoke execute on function public.admin_list_audit(text, integer, integer)                      from public, anon, authenticated;
revoke execute on function public.admin_update_setting(text, jsonb)                             from public, anon, authenticated;
revoke execute on function public.purge_expired_data()                                          from public, anon, authenticated;

-- Solo estas funciones se exponen a usuarios con sesión; cada una verifica el rol de administrador por dentro.
grant execute on function public.admin_stats()                                                  to authenticated;
grant execute on function public.admin_list_users(text, integer, integer)                       to authenticated;
grant execute on function public.admin_set_account_status(uuid, public.account_status, text)    to authenticated;
grant execute on function public.admin_list_qr(public.qr_status, integer, integer)              to authenticated;
grant execute on function public.admin_suspend_qr(uuid, text)                                   to authenticated;
grant execute on function public.admin_restore_qr(uuid, text)                                   to authenticated;
grant execute on function public.admin_list_tickets(public.ticket_status, integer, integer)     to authenticated;
grant execute on function public.admin_update_ticket(uuid, public.ticket_status, text)          to authenticated;
grant execute on function public.admin_list_audit(text, integer, integer)                       to authenticated;
grant execute on function public.admin_update_setting(text, jsonb)                              to authenticated;
grant execute on function public.purge_expired_data()                                           to service_role;
