-- =====================================================================
-- 0007 · Etapa 4: ficha pública, ubicación voluntaria y límites de uso
-- Todas las funciones son SOLO para service_role (Edge Functions). anon/authenticated no las ejecutan.
-- =====================================================================

-- ---------- Datos de abuso: nunca visibles para los dueños ----------
alter table public.shared_locations
  add column abuse_hash text check (char_length(abuse_hash) <= 128);
create index shared_locations_abuse_idx on public.shared_locations (abuse_hash, shared_at);

-- Los dueños leen solo columnas no sensibles (el hash de abuso queda reservado al sistema).
revoke select on public.shared_locations from authenticated;
grant select (id, animal_id, qr_id, kind, latitude, longitude, accuracy_m, manual_text, shared_at, read_at)
  on public.shared_locations to authenticated;
revoke select on public.scan_events from authenticated;
grant select (id, qr_id, animal_id, scanned_at, device_kind) on public.scan_events to authenticated;

-- ---------- Límite de frecuencia (ventana fija) ----------
create table public.rate_limits (
  bucket       text not null check (char_length(bucket) <= 40),
  hash         text not null check (char_length(hash) <= 128),
  window_start timestamptz not null,
  hits         integer not null default 1,
  primary key (bucket, hash, window_start)
);
create index rate_limits_window_idx on public.rate_limits (window_start);
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant all on public.rate_limits to service_role;

-- Registra un intento y devuelve true si sigue dentro del límite.
create function public.rate_limit_hit(p_bucket text, p_hash text, p_window_seconds integer, p_max integer)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  v_window timestamptz;
  v_hits   integer;
begin
  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits as r (bucket, hash, window_start)
  values (p_bucket, p_hash, v_window)
  on conflict (bucket, hash, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;
  return v_hits <= p_max;
end
$$;

-- Cuenta los intentos recientes sin registrar uno nuevo.
create function public.rate_limit_count(p_bucket text, p_hash text, p_window_seconds integer)
returns integer language sql stable security definer set search_path = ''
as $$
  select coalesce(sum(hits), 0)::integer from public.rate_limits
  where bucket = p_bucket and hash = p_hash
    and window_start > now() - make_interval(secs => p_window_seconds)
$$;

-- ---------- Ficha pública ----------
-- Lista blanca explícita de campos. No devuelve identificadores internos, correo ni domicilio.
-- Solo funciona con un QR activo de una cuenta activa. Registra el escaneo (sin datos personales).
create function public.get_public_profile(p_code text, p_abuse_hash text, p_device_kind text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_profile   jsonb;
  v_qr_id     uuid;
  v_animal_id uuid;
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9_-]{22}$' then
    return null;
  end if;

  select
    jsonb_build_object(
      'status',               a.status,
      'status_changed_at',    a.status_changed_at,
      'name',                 a.name,
      'species',              s.name_es,
      'species_group',        s.species_group,
      'breed',                a.breed,
      'sex',                  a.sex,
      'birth_date',           a.birth_date,
      'approx_age_months',    a.approx_age_months,
      'color',                a.color,
      'size',                 a.size,
      'approx_weight_kg',     a.approx_weight_kg,
      'physical_traits',      a.physical_traits,
      'distinguishing_marks', a.distinguishing_marks,
      'owner_name',           p.full_name,
      'health', (
        select jsonb_build_object(
          'diseases', h.diseases, 'current_medication', h.current_medication,
          'medication_dosage', h.medication_dosage, 'allergies', h.allergies,
          'forbidden_foods', h.forbidden_foods, 'vision_issues', h.vision_issues,
          'hearing_issues', h.hearing_issues, 'disabilities', h.disabilities,
          'mobility_issues', h.mobility_issues, 'special_care', h.special_care,
          'handling_instructions', h.handling_instructions, 'additional_notes', h.additional_notes,
          'species_details', h.species_details, 'is_current', h.is_current,
          'health_updated_at', h.health_updated_at)
        from public.animal_health h where h.animal_id = a.id),
      'phones', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'phone', cp.phone_e164, 'whatsapp', cp.is_whatsapp,
                 'label', cp.label, 'primary', cp.kind = 'primary')
               order by app.sort_order, cp.created_at)
        from public.animal_public_phones app
        join public.contact_phones cp on cp.id = app.phone_id
        where app.animal_id = a.id), '[]'::jsonb),
      'photos', coalesce((
        select jsonb_agg(ph.storage_path order by ph.is_primary desc, ph.sort_order, ph.created_at)
        from public.animal_photos ph where ph.animal_id = a.id), '[]'::jsonb)
    ),
    q.id,
    a.id
  into v_profile, v_qr_id, v_animal_id
  from public.qr_identifiers q
  join public.animals  a on a.id = q.animal_id
  join public.profiles p on p.id = a.owner_id
  join public.species  s on s.id = a.species_id
  where q.public_code = p_code
    and q.status = 'active'
    and p.account_status = 'active';

  if v_profile is null then
    return null;
  end if;

  insert into public.scan_events (qr_id, animal_id, abuse_hash, device_kind)
  values (v_qr_id, v_animal_id, left(p_abuse_hash, 128),
          case when p_device_kind in ('mobile', 'desktop') then p_device_kind else 'other' end);

  return v_profile;
end
$$;

-- ---------- Ubicación voluntaria ----------
create function public.submit_shared_location(
  p_code text, p_kind public.location_kind, p_lat numeric, p_lng numeric,
  p_accuracy numeric, p_text text, p_abuse_hash text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_qr_id     uuid;
  v_animal_id uuid;
  v_owner_id  uuid;
  v_name      text;
  v_status    public.animal_status;
  v_loc_id    uuid;
  v_notif_id  uuid;
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9_-]{22}$' then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  select q.id, a.id, a.owner_id, a.name, a.status
    into v_qr_id, v_animal_id, v_owner_id, v_name, v_status
  from public.qr_identifiers q
  join public.animals  a on a.id = q.animal_id
  join public.profiles p on p.id = a.owner_id
  where q.public_code = p_code and q.status = 'active' and p.account_status = 'active';

  if v_qr_id is null then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_status = 'deceased' then
    return jsonb_build_object('ok', false, 'reason', 'unavailable');
  end if;
  -- Tope por animal para que nadie inunde al responsable de avisos
  if (select count(*) from public.shared_locations
       where animal_id = v_animal_id and shared_at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'rate_limited');
  end if;

  insert into public.shared_locations (animal_id, qr_id, kind, latitude, longitude, accuracy_m, manual_text, abuse_hash)
  values (v_animal_id, v_qr_id, p_kind,
          case when p_kind = 'gps' then p_lat end,
          case when p_kind = 'gps' then p_lng end,
          case when p_kind = 'gps' then p_accuracy end,
          case when p_kind = 'manual' then p_text end,
          left(p_abuse_hash, 128))
  returning id into v_loc_id;

  select id into v_notif_id from public.notifications
  where payload ->> 'location_id' = v_loc_id::text order by created_at desc limit 1;

  return jsonb_build_object('ok', true, 'owner_id', v_owner_id, 'animal_id', v_animal_id,
                            'animal_name', v_name, 'notification_id', v_notif_id);
end
$$;

-- ---------- Retención: también limpia los contadores de límite ----------
create or replace function public.purge_expired_data()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.scan_events
   where scanned_at < now() - make_interval(days => public.get_setting_int('scan_retention_days', 90));
  delete from public.shared_locations
   where shared_at < now() - make_interval(days => public.get_setting_int('location_retention_days', 180));
  delete from public.rate_limits where window_start < now() - interval '2 days';
end
$$;

-- ---------- Permisos: solo service_role ----------
revoke execute on function public.rate_limit_hit(text, text, integer, integer)              from public, anon, authenticated;
revoke execute on function public.rate_limit_count(text, text, integer)                     from public, anon, authenticated;
revoke execute on function public.get_public_profile(text, text, text)                      from public, anon, authenticated;
revoke execute on function public.submit_shared_location(text, public.location_kind, numeric, numeric, numeric, text, text) from public, anon, authenticated;
revoke execute on function public.purge_expired_data()                                      from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, text, integer, integer)               to service_role;
grant execute on function public.rate_limit_count(text, text, integer)                      to service_role;
grant execute on function public.get_public_profile(text, text, text)                       to service_role;
grant execute on function public.submit_shared_location(text, public.location_kind, numeric, numeric, numeric, text, text) to service_role;
grant execute on function public.purge_expired_data()                                       to service_role;
