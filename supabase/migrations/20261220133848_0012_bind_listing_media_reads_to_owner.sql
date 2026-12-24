drop policy if exists "Published or owned listing media read" on storage.objects;

create policy "Owners read listing media"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'listing-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );