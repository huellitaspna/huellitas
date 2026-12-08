-- =====================================================================
-- 0001 · Fundamentos: extensiones, tipos enumerados y valores por defecto seguros
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- Seguridad por defecto: ningún objeto nuevo del esquema public queda accesible
-- para anon/authenticated. Cada permiso se concede de forma explícita (0004).
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- ---------- Tipos ----------
create type public.animal_status  as enum ('active', 'lost', 'found', 'deceased');
create type public.animal_sex     as enum ('male', 'female', 'unknown');
create type public.animal_size    as enum ('very_small', 'small', 'medium', 'large', 'very_large');
create type public.species_group  as enum ('mammal', 'bird', 'reptile', 'amphibian', 'other');
create type public.qr_status      as enum ('active', 'suspended', 'replaced');
create type public.location_kind  as enum ('gps', 'manual');
create type public.phone_kind     as enum ('primary', 'alternate');
create type public.app_role       as enum ('admin');
create type public.account_status as enum ('active', 'suspended');
create type public.ticket_status  as enum ('open', 'in_progress', 'closed');

-- Texto libre acotado (campos de salud y cuidados)
create domain public.note_text as text
  check (value is null or char_length(value) <= 1000);

-- ---------- Código público del QR ----------
-- 128 bits aleatorios codificados en base64url (22 caracteres, sin relleno).
-- Es un identificador de acceso público: NO es una contraseña ni otorga permisos.
create function public.generate_public_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select rtrim(translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/', '-_'), '=')
$$;

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;
