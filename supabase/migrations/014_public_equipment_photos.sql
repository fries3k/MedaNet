-- Replacement 014. Apply once after 013, including if the former 014 ran.
-- See PHASE_6.md for Vault setup. Migration creates no public originals.
begin;
create extension if not exists http with schema extensions;
create extension if not exists pg_cron;

do $$
begin
  if not exists (select 1 from storage.buckets where id = 'offer-photos' and public is false) then
    raise exception 'The private offer-photos bucket is required.';
  end if;
  if not exists (select 1 from vault.decrypted_secrets where name = 'medanet_url'
      and decrypted_secret ~ '^https://[a-z0-9]+\.supabase\.co$')
    or not exists (select 1 from vault.decrypted_secrets where name = 'medanet_storage_key'
      and decrypted_secret ~ '^sb_secret_') then
    raise exception 'Configure medanet_url and medanet_storage_key in Vault first.';
  end if;
end;
$$;

-- Fail rather than adopt a bucket that might contain unrelated objects.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('equipment-photos','equipment-photos',true,204800,array['image/jpeg']);

-- The public URL serves a known file without SELECT. Client roles cannot
-- list, upload, replace or delete these copies, even under broader policies.
create policy equipment_photos_server_only on storage.objects
  as restrictive for all to anon, authenticated
  using (bucket_id <> 'equipment-photos')
  with check (bucket_id <> 'equipment-photos');

-- Restore 009's original-only access. Upload validation from 012 remains.
drop policy catalog_photo_download on storage.objects;
alter policy offer_private on storage.objects using (bucket_id <> 'offer-photos');
alter policy offer_download_scope on storage.objects using (
  bucket_id <> 'offer-photos' or exists (
    select 1 from public.equipment_offers o where o.photo_path = storage.objects.name
  )
);

-- A single desired set drives publication, cleanup and both catalogue pages.
-- Only the pre-rendered JPEG is eligible. No private filenames or consent
-- tokens appear in public keys. A replacement gets a different URL.
create view medanet_private.published_photos as
with chosen as (
  select e.id, coalesce(e.catalog_override,
    case when o.photo_consent is not null then o.catalog_photo end) as source_path
  from public.equipment e left join public.equipment_offers o on o.id = e.offer_id
  where e.status in ('available','hold')
    and (e.catalog_group = 'curated' or (e.catalog_group = 'managed' and e.id like 'U-%'))
    and (e.offer_id is null or o.status in ('received','recall requested'))
)
select c.id, c.source_path,
  'published/' || encode(sha256(convert_to(c.source_path,'UTF8')), 'hex') || '.jpg' as public_path
from chosen c join storage.objects s on s.bucket_id = 'offer-photos' and s.name = c.source_path
where c.source_path ~ '^catalog/(partner|[0-9a-f-]{36})/[0-9a-f-]{36}\.jpg$'
  and s.metadata->>'mimetype' = 'image/jpeg'
  and (s.metadata->>'size')::bigint between 1 and 204800;
revoke all on medanet_private.published_photos from public, anon, authenticated, service_role;

create or replace function medanet_private.catalog_images(p_equipment_id text, p_partner_id text)
returns table (
  id text, partner_id text, name text, category text, condition text,
  model text, size text, accessories text, description text, inquiry_only boolean,
  accepts_requests boolean, checked_on date, availability text, notice_date date, photo text
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.partner_id, c.name, c.category, c.condition, c.model, c.size,
    c.accessories, c.description, c.inquiry_only, c.accepts_requests, c.checked_on,
    c.availability, c.notice_date,
    case when s.name is not null then p.public_path
      when e.catalog_group = 'managed' and e.source = 'stock' and e.photo_path like 'data:image/%'
      then medanet_private.checked_photo(e.photo_path) end
  from medanet_private.catalog_rows(p_equipment_id, p_partner_id, null, null) c
  join public.equipment e on e.id = c.id
  left join medanet_private.published_photos p on p.id = e.id
  left join storage.objects s on s.bucket_id = 'equipment-photos' and s.name = p.public_path
  order by c.position_no;
$$;

-- All callers above have been replaced. No CASCADE.
drop function medanet_private.catalog_download(text);
drop function medanet_private.visible_photo(text);

-- Only the migration owner runs this. Use Storage's copy and remove APIs,
-- never write to storage.objects. A failed request is retried next run.
create function medanet_private.sync_equipment_photos()
returns void language plpgsql security invoker set search_path = '' as $$
declare
  api text;
  headers extensions.http_header[];
  job record;
  result_status integer;
  failures integer := 0;
begin
  if not pg_try_advisory_xact_lock(hashtext('medanet.sync_equipment_photos')) then return; end if;
  for job in
    with existing as (
      select name from storage.objects where bucket_id = 'equipment-photos'
        and name ~ '^published/[0-9a-f]{64}\.jpg$'
    )
    select p.source_path, coalesce(p.public_path, x.name) as target
    from medanet_private.published_photos p full join existing x on x.name = p.public_path
    where x.name is null or p.public_path is null
    order by p.source_path nulls first
  loop
    if api is null then
      select decrypted_secret || '/storage/v1/object' into strict api
      from vault.decrypted_secrets where name = 'medanet_url'
        and decrypted_secret ~ '^https://[a-z0-9]+\.supabase\.co$';
      select array[extensions.http_header('apikey', decrypted_secret)] into strict headers
      from vault.decrypted_secrets where name = 'medanet_storage_key' and decrypted_secret ~ '^sb_secret_';
    end if;

    -- Recheck eligibility after any preceding HTTP calls.
    begin
      if job.source_path is null then
        if exists (select 1 from medanet_private.published_photos where public_path = job.target) then continue; end if;
        select status into result_status from extensions.http((
          'DELETE', api || '/equipment-photos', headers, 'application/json',
          jsonb_build_object('prefixes', jsonb_build_array(job.target))::text
        )::extensions.http_request);
      else
        if not exists (select 1 from medanet_private.published_photos where public_path = job.target) then continue; end if;
        select status into result_status from extensions.http((
          'POST', api || '/copy', headers, 'application/json',
          jsonb_build_object('bucketId','offer-photos','sourceKey',job.source_path,
            'destinationBucket','equipment-photos','destinationKey',job.target,
            'copyMetadata',false)::text
        )::extensions.http_request);
      end if;
      if result_status is null or result_status not between 200 and 299 then
        failures := failures + 1;
      end if;
    exception when others then
      -- Do not include request headers or response bodies in the job log.
      failures := failures + 1;
    end;
  end loop;
  if failures > 0 then raise exception 'Storage sync failed for % photo(s). Check Vault and Storage logs.', failures; end if;
end;
$$;
revoke all on function medanet_private.sync_equipment_photos() from public, anon, authenticated, service_role;

-- The first run backfills already published copies after this transaction
-- commits. Subsequent runs catch publication, withdrawal and archival even
-- when a browser closes. An idle run makes no HTTP requests.
select cron.schedule('medanet-equipment-photos','10 seconds',
  'select medanet_private.sync_equipment_photos()');
commit;
