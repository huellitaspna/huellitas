-- =====================================================================
-- 0006 · Datos de referencia (catálogo y parámetros). No son datos ficticios.
-- =====================================================================

insert into public.species (slug, name_es, species_group, sort_order) values
  ('perro',      'Perro',                 'mammal',    10),
  ('gato',       'Gato',                  'mammal',    20),
  ('conejo',     'Conejo',                'mammal',    30),
  ('huron',      'Hurón',                 'mammal',    40),
  ('cobayo',     'Cobayo',                'mammal',    50),
  ('hamster',    'Hámster',               'mammal',    60),
  ('chinchilla', 'Chinchilla',            'mammal',    70),
  ('caballo',    'Caballo',               'mammal',    80),
  ('cerdo',      'Cerdo',                 'mammal',    90),
  ('cabra',      'Cabra',                 'mammal',   100),
  ('oveja',      'Oveja',                 'mammal',   110),
  ('loro',       'Loro',                  'bird',     120),
  ('cotorra',    'Cotorra / periquito',   'bird',     130),
  ('canario',    'Canario',               'bird',     140),
  ('gallina',    'Gallina',               'bird',     150),
  ('otra-ave',   'Otra ave',              'bird',     160),
  ('tortuga',    'Tortuga',               'reptile',  170),
  ('lagarto',    'Lagarto / iguana',      'reptile',  180),
  ('serpiente',  'Serpiente',             'reptile',  190),
  ('otro-reptil','Otro reptil',           'reptile',  200),
  ('anfibio',    'Anfibio',               'amphibian',210),
  ('otro',       'Otro animal doméstico', 'other',    999);

insert into public.app_settings (key, value, description) values
  ('max_animals_per_user',    '50',  'Máximo de mascotas por cuenta (anti-abuso)'),
  ('max_photos_per_animal',   '6',   'Máximo de fotografías por mascota'),
  ('max_phones_per_user',     '5',   'Máximo de teléfonos por cuenta'),
  ('max_open_tickets',        '5',   'Máximo de solicitudes de soporte abiertas por usuario'),
  ('scan_retention_days',     '90',  'Días que se conservan los eventos de escaneo'),
  ('location_retention_days', '180', 'Días que se conservan las ubicaciones compartidas');
