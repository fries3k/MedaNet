-- Dedicated private bucket. Never overwrite an existing bucket configuration.
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('offer-photos','offer-photos',false,204800,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
do $$
begin
  if not exists (select 1 from storage.buckets where id = 'offer-photos' and public is false
      and file_size_limit = 204800
      and allowed_mime_types @> array['image/jpeg','image/png','image/webp']::text[]
      and allowed_mime_types <@ array['image/jpeg','image/png','image/webp']::text[]) then
    raise exception 'Check the private offer-photos bucket, MIME types and 204800 byte limit.';
  end if;
end;
$$;

-- An upload is immutable. Restrictive policies also fence this bucket off
-- from permissive policies a project might already have for other buckets.
create policy offer_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'offer-photos');
create policy offer_upload_scope on storage.objects as restrictive for insert to public
  with check (bucket_id <> 'offer-photos' or (
    (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]+/[0-9a-f-]{36}\.(jpg|png|webp)$'
  ));

-- The 004 offers policy already limits rows to the contributor and the
-- receiving organization.
create policy offer_private on storage.objects as restrictive for select to anon
  using (bucket_id <> 'offer-photos');
create policy offer_download on storage.objects for select to authenticated
  using (bucket_id = 'offer-photos');
create policy offer_download_scope on storage.objects as restrictive for select to authenticated
  using (bucket_id <> 'offer-photos' or exists (
    select 1 from public.equipment_offers o where o.photo_path = storage.objects.name
  ));
create policy offer_no_overwrite on storage.objects as restrictive for update to public
  using (bucket_id <> 'offer-photos') with check (bucket_id <> 'offer-photos');
create policy offer_no_delete on storage.objects as restrictive for delete to public
  using (bucket_id <> 'offer-photos');
commit;
