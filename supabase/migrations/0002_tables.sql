-- =====================================================================
-- 0002 · Tablas
-- =====================================================================

-- ---------- Cuentas ----------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  full_name      text not null check (char_length(btrim(full_name)) between 1 and 100),
  account_status public.account_status not null default 'active',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
comment on table public.profiles is 'Datos de cuenta. El correo y la contraseña viven solo en auth.users (Supabase Auth).';

create table public.user_roles (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
comment on table public.user_roles is 'Roles. Solo se modifica con SQL/service_role; ninguna política permite escribirla desde la app.';

-- ---------- Catálogo ----------
create table public.species (
  id            smallint generated always as identity primary key,
  slug          text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name_es       text not null,
  species_group public.species_group not null,
  sort_order    smallint not null default 100
);
comment on column public.species.species_group is 'Define qué campos específicos se muestran/validan en la ficha de salud.';

-- ---------- Animales ----------
create table public.animals (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name                text not null check (char_length(btrim(name)) between 1 and 60),
  species_id          smallint not null references public.species (id),
  breed               text check (char_length(breed) <= 80),
  sex                 public.animal_sex not null default 'unknown',
  birth_date          date check (birth_date <= current_date),
  approx_age_months   smallint check (approx_age_months between 0 and 600),
  color               text check (char_length(color) <= 60),
  size                public.animal_size,
  approx_weight_kg    numeric(7,2) check (approx_weight_kg > 0 and approx_weight_kg <= 2000),
  physical_traits     text check (char_length(physical_traits) <= 500),
  distinguishing_marks text check (char_length(distinguishing_marks) <= 500),
  microchip_number    text check (microchip_number ~ '^[0-9A-Za-z-]{9,20}$'),
  status              public.animal_status not null default 'active',
  status_changed_at   timestamptz not null default now(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (id, owner_id)
);
create index animals_owner_idx   on public.animals (owner_id);
create index animals_species_idx on public.animals (species_id);

create table public.animal_photos (
  id           uuid primary key default gen_random_uuid(),
  animal_id    uuid not null references public.animals (id) on delete cascade,
  storage_path text not null unique
               check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,100}$'),
  is_primary   boolean not null default false,
  sort_order   smallint not null default 0,
  created_at   timestamptz not null default now(),
  -- ruta convencional: {owner_id}/{animal_id}/{archivo}
  check (split_part(storage_path, '/', 2) = animal_id::text)
);
create index animal_photos_animal_idx on public.animal_photos (animal_id);
create unique index animal_photos_one_primary on public.animal_photos (animal_id) where is_primary;

create table public.animal_health (
  animal_id            uuid primary key references public.animals (id) on delete cascade,
  diseases             public.note_text,
  current_medication   public.note_text,
  medication_dosage    public.note_text,
  allergies            public.note_text,
  forbidden_foods      public.note_text,
  vision_issues        public.note_text,
  hearing_issues       public.note_text,
  disabilities         public.note_text,
  mobility_issues      public.note_text,
  special_care         public.note_text,
  handling_instructions public.note_text,
  additional_notes     public.note_text,
  species_details      jsonb not null default '{}'::jsonb check (jsonb_typeof(species_details) = 'object'),
  is_current           boolean not null default true,
  health_updated_at    timestamptz not null default now()
);
comment on column public.animal_health.species_details is 'Campos propios del grupo de especie. Claves permitidas validadas por trigger.';

-- ---------- Contacto ----------
create table public.contact_phones (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind        public.phone_kind not null default 'alternate',
  label       text check (char_length(label) <= 40),
  phone_e164  text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  is_whatsapp boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (user_id, phone_e164),
  unique (id, user_id)
);
create unique index contact_phones_one_primary on public.contact_phones (user_id) where kind = 'primary';

-- Qué teléfonos se muestran en la ficha QR de cada animal.
-- La clave foránea compuesta garantiza que animal y teléfono pertenecen al mismo usuario.
create table public.animal_public_phones (
  animal_id  uuid not null,
  phone_id   uuid not null,
  owner_id   uuid not null default auth.uid(),
  sort_order smallint not null default 0,
  primary key (animal_id, phone_id),
  foreign key (animal_id, owner_id) references public.animals (id, owner_id) on delete cascade,
  foreign key (phone_id, owner_id)  references public.contact_phones (id, user_id) on delete cascade
);
create index animal_public_phones_phone_idx on public.animal_public_phones (phone_id, owner_id);

-- ---------- Identificadores QR ----------
create table public.qr_identifiers (
  id            uuid primary key default gen_random_uuid(),
  animal_id     uuid not null references public.animals (id) on delete cascade,
  public_code   text not null unique default public.generate_public_code()
                check (public_code ~ '^[A-Za-z0-9_-]{22}$'),
  status        public.qr_status not null default 'active',
  status_reason text check (char_length(status_reason) <= 200),
  replaced_by   uuid references public.qr_identifiers (id) on delete set null,
  created_at    timestamptz not null default now(),
  suspended_at  timestamptz,
  replaced_at   timestamptz
);
create index qr_identifiers_animal_idx on public.qr_identifiers (animal_id);
create unique index qr_one_active_per_animal on public.qr_identifiers (animal_id) where status = 'active';

-- ---------- Historial y eventos ----------
create table public.animal_status_history (
  id         bigint generated always as identity primary key,
  animal_id  uuid not null references public.animals (id) on delete cascade,
  old_status public.animal_status,
  new_status public.animal_status not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users (id) on delete set null
);
create index animal_status_history_idx on public.animal_status_history (animal_id, changed_at desc);

-- Sin datos personales: solo un hash con sal (para limitar abuso) y tipo de dispositivo.
create table public.scan_events (
  id          bigint generated always as identity primary key,
  qr_id       uuid not null references public.qr_identifiers (id) on delete cascade,
  animal_id   uuid not null references public.animals (id) on delete cascade,
  scanned_at  timestamptz not null default now(),
  abuse_hash  text check (char_length(abuse_hash) <= 128),
  device_kind text check (device_kind in ('mobile', 'desktop', 'other'))
);
create index scan_events_animal_idx on public.scan_events (animal_id, scanned_at desc);
create index scan_events_time_idx   on public.scan_events (scanned_at);
create index scan_events_abuse_idx  on public.scan_events (abuse_hash, scanned_at);

create table public.shared_locations (
  id          uuid primary key default gen_random_uuid(),
  animal_id   uuid not null references public.animals (id) on delete cascade,
  qr_id       uuid references public.qr_identifiers (id) on delete set null,
  kind        public.location_kind not null,
  latitude    numeric(9,6) check (latitude  between -90  and 90),
  longitude   numeric(9,6) check (longitude between -180 and 180),
  accuracy_m  numeric(8,1) check (accuracy_m >= 0),
  manual_text text check (char_length(btrim(manual_text)) between 3 and 300),
  shared_at   timestamptz not null default now(),
  read_at     timestamptz,
  check (
    (kind = 'gps'    and latitude is not null and longitude is not null and manual_text is null) or
    (kind = 'manual' and manual_text is not null and latitude is null and longitude is null and accuracy_m is null)
  )
);
create index shared_locations_animal_idx on public.shared_locations (animal_id, shared_at desc);
create index shared_locations_time_idx   on public.shared_locations (shared_at);

create table public.notifications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  type          text not null check (type in ('location_shared')),
  payload       jsonb not null default '{}'::jsonb,
  read_at       timestamptz,
  email_sent_at timestamptz,
  created_at    timestamptz not null default now()
);
create index notifications_user_idx   on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
create index notifications_email_idx  on public.notifications (created_at) where email_sent_at is null;

-- ---------- Soporte, administración y sistema ----------
create table public.support_tickets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  subject    text not null check (char_length(btrim(subject)) between 3 and 120),
  message    text not null check (char_length(btrim(message)) between 10 and 2000),
  status     public.ticket_status not null default 'open',
  admin_note text check (char_length(admin_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_tickets_user_idx   on public.support_tickets (user_id, created_at desc);
create index support_tickets_status_idx on public.support_tickets (status, created_at);

-- Sin clave foránea a propósito: el registro de auditoría debe sobrevivir a la baja de usuarios.
create table public.admin_audit_log (
  id          bigint generated always as identity primary key,
  admin_id    uuid not null,
  action      text not null check (char_length(action) between 1 and 80),
  target_type text,
  target_id   text,
  detail      jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index admin_audit_log_time_idx   on public.admin_audit_log (created_at desc);
create index admin_audit_log_admin_idx  on public.admin_audit_log (admin_id, created_at desc);

create table public.app_settings (
  key         text primary key check (key ~ '^[a-z0-9_]{2,60}$'),
  value       jsonb not null,
  description text,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users (id) on delete set null
);

create table public.error_logs (
  id          bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  source      text not null check (char_length(source) <= 60),
  message     text not null check (char_length(message) <= 2000),
  context     jsonb not null default '{}'::jsonb,
  user_id     uuid references auth.users (id) on delete set null
);
create index error_logs_time_idx on public.error_logs (occurred_at desc);
