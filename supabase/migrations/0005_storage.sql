-- =====================================================================
-- 0005 · Almacenamiento de fotografías (bucket privado)
-- Ruta: {owner_id}/{animal_id}/{archivo}
-- La ficha pública recibirá URL firmadas de corta duración desde una Edge Function.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('animal-photos', 'animal-photos', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy animal_photos_objects_select on storage.objects for select to authenticated
  using (bucket_id = 'animal-photos'
         and (storage.foldername(objects.name))[1] = (select auth.uid())::text);

create policy animal_photos_objects_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'animal-photos'
    and (storage.foldername(objects.name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.animals a
      where a.id::text = (storage.foldername(objects.name))[2]
        and a.owner_id = (select auth.uid())
    )
  );

create policy animal_photos_objects_update on storage.objects for update to authenticated
  using (bucket_id = 'animal-photos'
         and (storage.foldername(objects.name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'animal-photos'
         and (storage.foldername(objects.name))[1] = (select auth.uid())::text);

create policy animal_photos_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'animal-photos'
         and (storage.foldername(objects.name))[1] = (select auth.uid())::text);
