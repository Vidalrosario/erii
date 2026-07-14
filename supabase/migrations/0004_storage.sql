-- ============================================================
-- OTHERLEVEL Control Center · 0004 — Storage de imágenes
-- Bucket público de solo lectura para que las tiendas sirvan
-- las fotos directamente por CDN; escritura solo para el equipo.
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-media',
  'product-media',
  true,
  5242880, -- 5 MB por archivo (las fotos se comprimen en el cliente antes de subir)
  array['image/jpeg','image/png','image/webp','image/avif']
)
on conflict (id) do nothing;

create policy "product media publica lectura"
  on storage.objects for select
  using (bucket_id = 'product-media');

create policy "product media subida equipo"
  on storage.objects for insert
  with check (
    bucket_id = 'product-media'
    and public.has_role('superadmin','admin','editor')
  );

create policy "product media actualizar equipo"
  on storage.objects for update
  using (
    bucket_id = 'product-media'
    and public.has_role('superadmin','admin','editor')
  );

create policy "product media borrar equipo"
  on storage.objects for delete
  using (
    bucket_id = 'product-media'
    and public.has_role('superadmin','admin')
  );
