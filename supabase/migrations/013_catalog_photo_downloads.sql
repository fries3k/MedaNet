-- Apply once after 012. No changes to files, consent or bucket visibility.
begin;

do $$
begin
  if not exists (select 1 from storage.buckets where id = 'offer-photos' and public is false) then
    raise exception 'Expected the existing private offer-photos bucket.';
  end if;
end;
$$;

-- Supabase Storage uses object.get_authenticated for the private download
-- route, including SDK downloads with the anon role. This is an operation
-- name, not a requirement that the visitor has an account.
-- https://supabase.com/docs/guides/storage/schema/helper-functions
--
-- Some requests may lack the operation label. Only accept an unlabelled
-- or legacy GET for this exact key. Storage supplies the method and path.
-- Ignore query parameters such as cacheNonce, never a filename segment.
-- https://github.com/supabase/storage/blob/master/src/internal/database/postgres/scope.ts
create function medanet_private.catalog_download(object_name text)
returns boolean language sql stable security invoker set search_path = '' as $$
  select medanet_private.visible_photo(object_name) and (
    storage.allow_only_operation('storage.object.get_authenticated')
    or (
      coalesce(current_setting('storage.operation', true), '') in
        ('', 'object.get', 'storage.object.get', 'object.get_authenticated')
      and current_setting('request.method', true) = 'GET'
      and split_part(current_setting('request.path', true), '?', 1) in (
        '/object/offer-photos/' || object_name,
        '/storage/v1/object/offer-photos/' || object_name,
        '/object/authenticated/offer-photos/' || object_name,
        '/storage/v1/object/authenticated/offer-photos/' || object_name
      )
    )
  ) is true;
$$;
revoke all on function medanet_private.catalog_download(text) from public, anon, authenticated, service_role;
grant execute on function medanet_private.catalog_download(text) to anon, authenticated;

-- Keep both policies restrictive. The permissive policies from 009 and
-- 011 still apply. No new access for listing, signing or mutations.
alter policy offer_private on storage.objects using (
  bucket_id <> 'offer-photos' or medanet_private.catalog_download(name)
);

-- Original uploads remain scoped by the caller's equipment_offers RLS.
alter policy offer_download_scope on storage.objects using (
  bucket_id <> 'offer-photos'
  or exists (select 1 from public.equipment_offers o where o.photo_path = storage.objects.name)
  or medanet_private.catalog_download(name)
);

commit;
