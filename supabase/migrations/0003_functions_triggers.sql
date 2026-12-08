-- =====================================================================
-- 0003 · Funciones auxiliares, triggers y RPC
-- Todas las funciones fijan search_path vacío (nombres siempre calificados).
-- =====================================================================

-- ---------- Ayudantes usados por las políticas RLS ----------
create function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = (select auth.uid()) and role = 'admin'
  )
$$;

create function public.account_is_active()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and account_status = 'active'
  )
$$;

create function public.owns_animal(p_animal_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.animals
    where id = p_animal_id and owner_id = (select auth.uid())
  )
$$;

create function public.get_setting_int(p_key text, p_default integer)
returns integer language sql stable security definer set search_path = ''
as $$
  select coalesce((select (value #>> '{}')::integer from public.app_settings where key = p_key), p_default)
$$;

-- ---------- Alta de usuario: crea el perfil ----------
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    left(coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Responsable'
    ), 100)
  );
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Límites razonables contra abuso ----------
create function public.enforce_row_limit()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_limit integer;
  v_count integer;
begin
  case tg_table_name
    when 'animals' then
      v_limit := public.get_setting_int('max_animals_per_user', 50);
      select count(*) into v_count from public.animals where owner_id = new.owner_id;
    when 'animal_photos' then
      v_limit := public.get_setting_int('max_photos_per_animal', 6);
      select count(*) into v_count from public.animal_photos where animal_id = new.animal_id;
    when 'contact_phones' then
      v_limit := public.get_setting_int('max_phones_per_user', 5);
      select count(*) into v_count from public.contact_phones where user_id = new.user_id;
    when 'support_tickets' then
      v_limit := public.get_setting_int('max_open_tickets', 5);
      select count(*) into v_count from public.support_tickets
        where user_id = new.user_id and status <> 'closed';
  end case;

  if v_count >= v_limit then
    raise exception 'limit_exceeded:%', tg_table_name using errcode = 'P0001';
  end if;
  return new;
end
$$;

create trigger animals_limit         before insert on public.animals         for each row execute function public.enforce_row_limit();
create trigger animal_photos_limit   before insert on public.animal_photos   for each row execute function public.enforce_row_limit();
create trigger contact_phones_limit  before insert on public.contact_phones  for each row execute function public.enforce_row_limit();
create trigger support_tickets_limit before insert on public.support_tickets for each row execute function public.enforce_row_limit();

-- ---------- Animales: estado, marcas de tiempo y registros derivados ----------
create function public.animals_before_write()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.status_changed_at := now();
  else
    -- status_changed_at solo lo mueve un cambio real de estado (no se puede falsear)
    if new.status is distinct from old.status then
      new.status_changed_at := now();
    else
      new.status_changed_at := old.status_changed_at;
    end if;
    new.updated_at := now();
  end if;
  return new;
end
$$;

create trigger animals_before_write
  before insert or update on public.animals
  for each row execute function public.animals_before_write();

-- Al crear un animal: ficha de salud vacía, QR activo e historial inicial.
create function public.animals_after_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.animal_health (animal_id) values (new.id);
  insert into public.qr_identifiers (animal_id) values (new.id);
  insert into public.animal_status_history (animal_id, old_status, new_status, changed_by)
  values (new.id, null, new.status, (select auth.uid()));
  return new;
end
$$;

create trigger animals_after_insert
  after insert on public.animals
  for each row execute function public.animals_after_insert();

create function public.animals_after_status_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.animal_status_history (animal_id, old_status, new_status, changed_by)
  values (new.id, old.status, new.status, (select auth.uid()));
  return new;
end
$$;

create trigger animals_after_status_change
  after update of status on public.animals
  for each row when (old.status is distinct from new.status)
  execute function public.animals_after_status_change();

-- Si cambia el grupo de especie, los campos específicos anteriores dejan de aplicar.
create function public.animals_after_species_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (select species_group from public.species where id = old.species_id)
     is distinct from
     (select species_group from public.species where id = new.species_id) then
    update public.animal_health set species_details = '{}'::jsonb where animal_id = new.id;
  end if;
  return new;
end
$$;

create trigger animals_after_species_change
  after update of species_id on public.animals
  for each row when (old.species_id is distinct from new.species_id)
  execute function public.animals_after_species_change();

-- ---------- Ficha de salud ----------
create function public.animal_health_touch()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.health_updated_at := now();
  return new;
end
$$;

create trigger animal_health_touch
  before update on public.animal_health
  for each row execute function public.animal_health_touch();

-- Claves permitidas por grupo de especie (propuesta inicial; se amplía con una migración).
create function public.validate_species_details()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_group   public.species_group;
  v_allowed text[];
  v_key     text;
  v_val     jsonb;
begin
  if new.species_details = '{}'::jsonb then
    return new;
  end if;
  if length(new.species_details::text) > 2000 then
    raise exception 'species_details demasiado grande' using errcode = '22023';
  end if;

  select s.species_group into v_group
  from public.animals a join public.species s on s.id = a.species_id
  where a.id = new.animal_id;

  v_allowed := case v_group
    when 'mammal'  then array['neutered', 'vaccines_up_to_date', 'dewormed']
    when 'bird'    then array['wing_clipped', 'ring_number', 'diet_type']
    when 'reptile' then array['heating_needs', 'humidity_needs', 'diet_type']
    else array[]::text[]
  end;

  for v_key, v_val in select * from jsonb_each(new.species_details) loop
    if not (v_key = any (v_allowed)) then
      raise exception 'Campo "%" no permitido para este tipo de animal', v_key using errcode = '22023';
    end if;
    if jsonb_typeof(v_val) not in ('string', 'boolean', 'number')
       or (jsonb_typeof(v_val) = 'string' and char_length(v_val #>> '{}') > 200) then
      raise exception 'Valor inválido para "%"', v_key using errcode = '22023';
    end if;
  end loop;
  return new;
end
$$;

create trigger validate_species_details
  before insert or update of species_details on public.animal_health
  for each row execute function public.validate_species_details();

-- ---------- Ubicaciones compartidas -> notificación para el responsable ----------
create function public.notify_location_shared()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, payload)
  select a.owner_id, 'location_shared',
         jsonb_build_object('animal_id', new.animal_id, 'location_id', new.id)
  from public.animals a
  where a.id = new.animal_id;
  return new;
end
$$;

create trigger notify_location_shared
  after insert on public.shared_locations
  for each row execute function public.notify_location_shared();

-- ---------- Auditoría inmutable ----------
create function public.prevent_audit_changes()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception 'admin_audit_log es de solo agregado' using errcode = '42501';
end
$$;

create trigger admin_audit_log_immutable
  before update or delete on public.admin_audit_log
  for each row execute function public.prevent_audit_changes();

-- ---------- updated_at ----------
create trigger profiles_updated_at        before update on public.profiles        for each row execute function public.set_updated_at();
create trigger support_tickets_updated_at before update on public.support_tickets for each row execute function public.set_updated_at();

-- ---------- RPC: reemplazar el QR de un animal ----------
-- El QR anterior queda inutilizable; el perfil y sus datos se conservan.
-- También sirve para obtener un QR nuevo si el activo fue suspendido por un administrador.
create function public.replace_my_qr(p_animal_id uuid, p_reason text default null)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_old_id   uuid;
  v_new_id   uuid;
  v_new_code text;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not public.owns_animal(p_animal_id) or not public.account_is_active() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  perform 1 from public.animals where id = p_animal_id for update;

  select id into v_old_id from public.qr_identifiers
  where animal_id = p_animal_id and status = 'active';

  if v_old_id is not null then
    update public.qr_identifiers
       set status = 'replaced', replaced_at = now(), status_reason = left(p_reason, 200)
     where id = v_old_id;
  end if;

  insert into public.qr_identifiers (animal_id) values (p_animal_id)
  returning id, public_code into v_new_id, v_new_code;

  if v_old_id is not null then
    update public.qr_identifiers set replaced_by = v_new_id where id = v_old_id;
  end if;
  return v_new_code;
end
$$;

-- ---------- Retención de datos (ejecutar periódicamente: pg_cron o Edge Function) ----------
create function public.purge_expired_data()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.scan_events
   where scanned_at < now() - make_interval(days => public.get_setting_int('scan_retention_days', 90));
  delete from public.shared_locations
   where shared_at < now() - make_interval(days => public.get_setting_int('location_retention_days', 180));
end
$$;
