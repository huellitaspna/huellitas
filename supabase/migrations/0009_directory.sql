-- =====================================================================
-- 0009 · Guía de servicios (avisos de emprendimientos relacionados con animales)
-- Principios:
--   * Los avisos los carga y administra solo el equipo (administrador); el cobro es manual (fecha "vigente hasta").
--   * El público consulta únicamente a través de la Edge Function "directory" (service_role): anon no lee tablas.
--   * Lo público es una lista blanca de campos; la nota interna y el estado de pago nunca salen.
--   * Esta guía es independiente de las fichas de mascotas, que siguen siendo privadas.
-- =====================================================================

create extension if not exists unaccent with schema extensions;

-- ---------- Ayudantes ----------
-- Minúsculas y sin tildes, para que "parana" encuentre "Paraná".
create function public.norm_text(p_text text)
returns text language sql stable set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, btrim(coalesce(p_text, ''))))
$$;

-- Fecha de hoy en Argentina (la vigencia de un aviso termina al final de ese día).
create function public.ar_today()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Argentina/Buenos_Aires')::date $$;

create function public.ar_provinces()
returns text[] language sql immutable set search_path = ''
as $$
  select array['Buenos Aires', 'Ciudad Autónoma de Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba',
               'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones',
               'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe',
               'Santiago del Estero', 'Tierra del Fuego', 'Tucumán']
$$;

-- ---------- Tablas ----------
create table public.ad_categories (
  slug       text primary key check (slug ~ '^[a-z-]{2,30}$'),
  name_es    text not null,
  sort_order smallint not null default 100
);

insert into public.ad_categories (slug, name_es, sort_order) values
  ('chapitas',   'Chapitas y grabados',          10),
  ('forrajeria', 'Forrajerías y alimentos',      20),
  ('peluqueria', 'Peluquerías y estética',       30),
  ('guarderia',  'Guarderías y hoteles',         40),
  ('paseos',     'Paseadores y adiestramiento',  50),
  ('accesorios', 'Tiendas y accesorios',         60),
  ('otros',      'Otros servicios',              99);

create table public.directory_ads (
  id               uuid primary key default gen_random_uuid(),
  business_name    text not null check (char_length(btrim(business_name)) between 2 and 80),
  category         text not null references public.ad_categories (slug),
  description      text check (char_length(description) <= 300),
  services         text check (char_length(services) <= 200),
  address          text not null check (char_length(btrim(address)) between 3 and 120),
  city             text not null check (char_length(btrim(city)) between 2 and 80),
  city_norm        text not null,
  province         text not null check (province = any (public.ar_provinces())),
  postal_code      text not null check (postal_code ~ '^[0-9]{4}$'),
  phone_e164       text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp         boolean not null default false,
  website          text check (website ~ '^https://[^[:space:]]{3,200}$'),
  latitude         numeric(9,6) check (latitude between -90 and 90),
  longitude        numeric(9,6) check (longitude between -180 and 180),
  ships_nationwide boolean not null default false,
  logo_path        text check (logo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,100}$'),
  active           boolean not null default true,
  valid_until      date not null,
  admin_note       text check (char_length(admin_note) <= 500),   -- interna: cobros, contacto; nunca se publica
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid references auth.users (id) on delete set null,
  check ((latitude is null) = (longitude is null)),
  check (logo_path is null or split_part(logo_path, '/', 1) = id::text)
);
create index directory_ads_place_idx    on public.directory_ads (province, city_norm);
create index directory_ads_postal_idx   on public.directory_ads (postal_code);
create index directory_ads_category_idx on public.directory_ads (category);
create index directory_ads_valid_idx    on public.directory_ads (valid_until) where active;

alter table public.ad_categories enable row level security;
alter table public.directory_ads enable row level security;
revoke all on public.ad_categories, public.directory_ads from anon, authenticated;
grant all on public.ad_categories, public.directory_ads to service_role;

create function public.directory_ads_before_write()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.city_norm  := public.norm_text(new.city);
  new.updated_at := now();
  return new;
end
$$;
create trigger directory_ads_before_write before insert or update on public.directory_ads
  for each row execute function public.directory_ads_before_write();

-- Escapa comodines de LIKE en lo que escribe la persona.
create function public.like_escape(p_text text)
returns text language sql immutable set search_path = ''
as $$ select replace(replace(replace(p_text, '\', '\\'), '%', '\%'), '_', '\_') $$;

-- ---------- Consulta pública (solo service_role, vía Edge Function) ----------
create function public.directory_facets()
returns jsonb language sql stable security definer set search_path = ''
as $$
  with live as (
    select * from public.directory_ads where active and valid_until >= public.ar_today()
  )
  select jsonb_build_object(
    'total', (select count(*) from live),
    'provinces', coalesce((select jsonb_agg(jsonb_build_object('name', t.province, 'count', t.n) order by t.province)
                           from (select province, count(*) as n from live group by province) t), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('slug', c.slug, 'name', c.name_es, 'count', coalesce(t.n, 0)) order by c.sort_order)
                            from public.ad_categories c
                            left join (select category, count(*) as n from live group by category) t on t.category = c.slug), '[]'::jsonb))
$$;

-- Sugerencias mientras se escribe: solo lugares que ya tienen avisos vigentes.
create function public.directory_suggest(p_q text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_q    text := public.norm_text(p_q);
  v_like text;
  v_out  jsonb;
begin
  if char_length(v_q) < 2 or char_length(v_q) > 40 then
    return '[]'::jsonb;
  end if;
  v_like := public.like_escape(v_q);

  if v_q ~ '^[0-9]{1,4}$' then
    select coalesce(jsonb_agg(jsonb_build_object('kind', 'postal', 'label', 'CP ' || t.postal_code || ' · ' || t.city,
             'province', t.province, 'city', t.city, 'postal', t.postal_code, 'count', t.n) order by t.n desc, t.postal_code), '[]'::jsonb)
      into v_out
    from (select a.postal_code, min(a.city) as city, min(a.province) as province, count(*) as n
            from public.directory_ads a
           where a.active and a.valid_until >= public.ar_today() and a.postal_code like v_like || '%'
           group by a.postal_code order by count(*) desc, a.postal_code limit 8) t;
    return v_out;
  end if;

  select coalesce(jsonb_agg(x.j order by x.ord, x.n desc, x.lbl), '[]'::jsonb) into v_out
  from (
    (select 0 as ord, t.n, t.province as lbl,
            jsonb_build_object('kind', 'province', 'label', t.province, 'province', t.province, 'city', null, 'postal', null, 'count', t.n) as j
       from (select a.province, count(*) as n from public.directory_ads a
              where a.active and a.valid_until >= public.ar_today()
                and (public.norm_text(a.province) like v_like || '%' or public.norm_text(a.province) like '% ' || v_like || '%')
              group by a.province) t)
    union all
    (select 1, t.n, t.city,
            jsonb_build_object('kind', 'city', 'label', t.city || ' (' || t.province || ')', 'province', t.province, 'city', t.city, 'postal', null, 'count', t.n)
       from (select min(a.city) as city, a.province, count(*) as n from public.directory_ads a
              where a.active and a.valid_until >= public.ar_today()
                and (a.city_norm like v_like || '%' or a.city_norm like '% ' || v_like || '%')
              group by a.city_norm, a.province) t)
    order by 1, 2 desc, 3
    limit 8
  ) x;
  return v_out;
end
$$;

-- Búsqueda. Primero lo local (coincide con lo elegido), después los que envían a todo el país.
-- Dentro de cada grupo el orden rota según p_seed: ningún aviso queda siempre primero.
create function public.directory_search(
  p_province text, p_city text, p_postal text, p_category text, p_seed text, p_limit integer, p_offset integer)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_prov text := nullif(btrim(coalesce(p_province, '')), '');
  v_city text := nullif(public.norm_text(p_city), '');
  v_cp   text := nullif(regexp_replace(coalesce(p_postal, ''), '[^0-9]', '', 'g'), '');
  v_cat  text := nullif(btrim(coalesce(p_category, '')), '');
  v_has_loc boolean;
  v_result  jsonb;
begin
  p_limit  := least(greatest(coalesce(p_limit, 20), 1), 50);
  p_offset := greatest(coalesce(p_offset, 0), 0);
  v_has_loc := v_prov is not null or v_city is not null or v_cp is not null;

  with hits as (
    select a.*,
           ((v_prov is null or a.province = v_prov)
            and (v_city is null or a.city_norm like public.like_escape(v_city) || '%')
            and (v_cp is null or a.postal_code = v_cp)) as is_local
    from public.directory_ads a
    where a.active and a.valid_until >= public.ar_today()
      and (v_cat is null or a.category = v_cat)
  ), filtered as (
    select * from hits where not v_has_loc or is_local or ships_nationwide
  ), page as (
    select * from filtered
    order by is_local desc, md5(id::text || coalesce(p_seed, ''))
    limit p_limit offset p_offset
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'name', t.business_name, 'category', t.category, 'category_name', c.name_es,
               'description', t.description, 'services', t.services, 'address', t.address, 'city', t.city,
               'province', t.province, 'postal_code', t.postal_code, 'phone', t.phone_e164, 'whatsapp', t.whatsapp,
               'website', t.website, 'latitude', t.latitude, 'longitude', t.longitude,
               'ships_nationwide', t.ships_nationwide, 'logo_path', t.logo_path, 'local', t.is_local)
             order by t.is_local desc, md5(t.id::text || coalesce(p_seed, '')))
      from page t join public.ad_categories c on c.slug = t.category), '[]'::jsonb))
  into v_result;

  return v_result;
end
$$;

-- ---------- Administración ----------
create function public.admin_save_ad(p_id uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_name  text := btrim(coalesce(p_data ->> 'business_name', ''));
  v_cat   text := btrim(coalesce(p_data ->> 'category', ''));
  v_desc  text := nullif(btrim(coalesce(p_data ->> 'description', '')), '');
  v_serv  text := nullif(btrim(coalesce(p_data ->> 'services', '')), '');
  v_addr  text := btrim(coalesce(p_data ->> 'address', ''));
  v_city  text := btrim(coalesce(p_data ->> 'city', ''));
  v_prov  text := btrim(coalesce(p_data ->> 'province', ''));
  v_cp    text := btrim(coalesce(p_data ->> 'postal_code', ''));
  v_phone text := btrim(coalesce(p_data ->> 'phone_e164', ''));
  v_web   text := nullif(btrim(coalesce(p_data ->> 'website', '')), '');
  v_logo  text := nullif(btrim(coalesce(p_data ->> 'logo_path', '')), '');
  v_note  text := nullif(btrim(coalesce(p_data ->> 'admin_note', '')), '');
  v_wa    boolean := case when jsonb_typeof(p_data -> 'whatsapp') = 'boolean' then (p_data ->> 'whatsapp')::boolean else false end;
  v_nat   boolean := case when jsonb_typeof(p_data -> 'ships_nationwide') = 'boolean' then (p_data ->> 'ships_nationwide')::boolean else false end;
  v_act   boolean := case when jsonb_typeof(p_data -> 'active') = 'boolean' then (p_data ->> 'active')::boolean else true end;
  v_lat   numeric;
  v_lng   numeric;
  v_valid date;
  v_exists boolean;
begin
  perform public.require_admin();
  if p_id is null or p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'invalid_value'; end if;

  if char_length(v_name) not between 2 and 80 then raise exception 'invalid_value:business_name'; end if;
  if not exists (select 1 from public.ad_categories where slug = v_cat) then raise exception 'invalid_value:category'; end if;
  if v_desc is not null and char_length(v_desc) > 300 then raise exception 'invalid_value:description'; end if;
  if v_serv is not null and char_length(v_serv) > 200 then raise exception 'invalid_value:services'; end if;
  if char_length(v_addr) not between 3 and 120 then raise exception 'invalid_value:address'; end if;
  if char_length(v_city) not between 2 and 80 then raise exception 'invalid_value:city'; end if;
  if not (v_prov = any (public.ar_provinces())) then raise exception 'invalid_value:province'; end if;
  if v_cp !~ '^[0-9]{4}$' then raise exception 'invalid_value:postal_code'; end if;
  if v_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'invalid_value:phone_e164'; end if;
  if v_web is not null and v_web !~ '^https://[^[:space:]]{3,200}$' then raise exception 'invalid_value:website'; end if;
  if v_note is not null and char_length(v_note) > 500 then raise exception 'invalid_value:admin_note'; end if;
  if v_logo is not null and (v_logo !~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,100}$' or split_part(v_logo, '/', 1) <> p_id::text) then
    raise exception 'invalid_value:logo_path';
  end if;

  if (p_data ? 'latitude' and jsonb_typeof(p_data -> 'latitude') not in ('number', 'null'))
     or (p_data ? 'longitude' and jsonb_typeof(p_data -> 'longitude') not in ('number', 'null')) then
    raise exception 'invalid_value:coordinates';
  end if;
  v_lat := case when jsonb_typeof(p_data -> 'latitude') = 'number' then (p_data ->> 'latitude')::numeric end;
  v_lng := case when jsonb_typeof(p_data -> 'longitude') = 'number' then (p_data ->> 'longitude')::numeric end;
  if (v_lat is null) <> (v_lng is null) or v_lat not between -90 and 90 or v_lng not between -180 and 180 then
    raise exception 'invalid_value:coordinates';
  end if;

  if jsonb_typeof(p_data -> 'valid_until') <> 'string' or (p_data ->> 'valid_until') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'invalid_value:valid_until';
  end if;
  begin
    v_valid := (p_data ->> 'valid_until')::date;
  exception when others then
    raise exception 'invalid_value:valid_until';
  end;
  if v_valid > public.ar_today() + 1830 then raise exception 'invalid_value:valid_until'; end if;

  select exists (select 1 from public.directory_ads where id = p_id) into v_exists;
  if v_exists then
    update public.directory_ads set
      business_name = v_name, category = v_cat, description = v_desc, services = v_serv, address = v_addr,
      city = v_city, province = v_prov, postal_code = v_cp, phone_e164 = v_phone, whatsapp = v_wa, website = v_web,
      latitude = v_lat, longitude = v_lng, ships_nationwide = v_nat, logo_path = v_logo, active = v_act,
      valid_until = v_valid, admin_note = v_note
    where id = p_id;
  else
    insert into public.directory_ads (id, business_name, category, description, services, address, city, province,
      postal_code, phone_e164, whatsapp, website, latitude, longitude, ships_nationwide, logo_path, active,
      valid_until, admin_note, created_by)
    values (p_id, v_name, v_cat, v_desc, v_serv, v_addr, v_city, v_prov, v_cp, v_phone, v_wa, v_web, v_lat, v_lng,
      v_nat, v_logo, v_act, v_valid, v_note, (select auth.uid()));
  end if;

  perform public.log_admin_action(case when v_exists then 'ad.update' else 'ad.create' end, 'ad', p_id::text,
    jsonb_build_object('business_name', v_name, 'category', v_cat, 'city', v_city, 'province', v_prov,
                       'valid_until', v_valid, 'active', v_act));
  return p_id;
end
$$;

create function public.admin_list_ads(
  p_state text default null, p_category text default null, p_search text default null,
  p_limit integer default 25, p_offset integer default 0)
returns table (
  id uuid, business_name text, category text, category_name text, description text, services text,
  address text, city text, province text, postal_code text, phone_e164 text, whatsapp boolean, website text,
  latitude numeric, longitude numeric, ships_nationwide boolean, logo_path text, active boolean,
  valid_until date, admin_note text, state text, days_left integer, created_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_like text;
begin
  perform public.require_admin();
  p_limit  := least(greatest(coalesce(p_limit, 25), 1), 100);
  p_offset := greatest(coalesce(p_offset, 0), 0);
  v_like := case when coalesce(btrim(p_search), '') = '' then null
                 else '%' || public.like_escape(public.norm_text(p_search)) || '%' end;

  return query
  with base as (
    select a.*, c.name_es as cname,
           case when not a.active then 'paused'
                when a.valid_until < public.ar_today() then 'expired'
                when a.valid_until <= public.ar_today() + 7 then 'expiring'
                else 'live' end as st,
           (a.valid_until - public.ar_today()) as dl
    from public.directory_ads a join public.ad_categories c on c.slug = a.category
  )
  select b.id, b.business_name, b.category, b.cname, b.description, b.services, b.address, b.city, b.province,
         b.postal_code, b.phone_e164, b.whatsapp, b.website, b.latitude, b.longitude, b.ships_nationwide,
         b.logo_path, b.active, b.valid_until, b.admin_note, b.st, b.dl, b.created_at, count(*) over ()
  from base b
  where (p_state is null or p_state = ''
         or (p_state = 'active' and b.st in ('live', 'expiring'))
         or b.st = p_state)
    and (p_category is null or p_category = '' or b.category = p_category)
    and (v_like is null or public.norm_text(b.business_name) like v_like or b.city_norm like v_like)
  order by b.valid_until, b.business_name, b.id
  limit p_limit offset p_offset;
end
$$;

-- Devuelve la ruta del logo para que la app borre el archivo.
create function public.admin_delete_ad(p_id uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_logo text;
  v_name text;
begin
  perform public.require_admin();
  select logo_path, business_name into v_logo, v_name from public.directory_ads where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  delete from public.directory_ads where id = p_id;
  perform public.log_admin_action('ad.delete', 'ad', p_id::text, jsonb_build_object('business_name', v_name));
  return v_logo;
end
$$;

create function public.admin_directory_summary()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'live',        (select count(*) from public.directory_ads where active and valid_until >= public.ar_today()),
    'expiring_7d', (select count(*) from public.directory_ads where active and valid_until between public.ar_today() and public.ar_today() + 7),
    'expired',     (select count(*) from public.directory_ads where active and valid_until < public.ar_today()),
    'paused',      (select count(*) from public.directory_ads where not active));
end
$$;

-- ---------- Logos (bucket público de solo lectura; solo administradores escriben) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ad-logos', 'ad-logos', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy ad_logos_select on storage.objects for select to authenticated
  using (bucket_id = 'ad-logos');
create policy ad_logos_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'ad-logos' and public.is_admin());
create policy ad_logos_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'ad-logos' and public.is_admin()) with check (bucket_id = 'ad-logos' and public.is_admin());
create policy ad_logos_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'ad-logos' and public.is_admin());

-- ---------- Permisos ----------
revoke execute on function public.norm_text(text), public.ar_today(), public.ar_provinces(), public.like_escape(text),
  public.directory_ads_before_write() from public, anon, authenticated;
revoke execute on function public.directory_facets(), public.directory_suggest(text),
  public.directory_search(text, text, text, text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.directory_facets(), public.directory_suggest(text),
  public.directory_search(text, text, text, text, text, integer, integer) to service_role;

revoke execute on function public.admin_save_ad(uuid, jsonb), public.admin_list_ads(text, text, text, integer, integer),
  public.admin_delete_ad(uuid), public.admin_directory_summary() from public, anon, authenticated;
grant execute on function public.admin_save_ad(uuid, jsonb), public.admin_list_ads(text, text, text, integer, integer),
  public.admin_delete_ad(uuid), public.admin_directory_summary() to authenticated;
