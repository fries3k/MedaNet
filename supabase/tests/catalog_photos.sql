-- Read only after replacement 014. Run each SELECT separately in the SQL Editor.
-- Expect true in all check columns after a successful synchronization.
select
  exists (select 1 from storage.buckets where id = 'offer-photos' and public is false)
    as originals_private,
  exists (select 1 from storage.buckets where id = 'equipment-photos' and public is true
    and file_size_limit = 204800 and allowed_mime_types = array['image/jpeg']) as jpeg_bucket,
  exists (select 1 from cron.job where jobname = 'medanet-equipment-photos' and active) as scheduled,
  exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
    and policyname = 'equipment_photos_server_only' and permissive = 'RESTRICTIVE'
    and cmd = 'ALL') as public_bucket_locked,
  not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
    and policyname = 'catalog_photo_download') as old_policy_removed,
  not has_function_privilege('anon','medanet_private.sync_equipment_photos()','EXECUTE')
    and not has_function_privilege('authenticated','medanet_private.sync_equipment_photos()','EXECUTE')
    as owner_only,
  not exists (select 1 from medanet_private.published_photos p
    left join storage.objects s on s.bucket_id = 'equipment-photos' and s.name = p.public_path
    where s.id is null) as all_copied,
  not exists (select 1 from storage.objects s where s.bucket_id = 'equipment-photos'
    and not exists (select 1 from medanet_private.published_photos p where p.public_path = s.name))
    as no_stale_files,
  not exists (select 1 from public.catalog_with_images(null,null) c
    left join medanet_private.published_photos p on p.id = c.id
    where c.photo is distinct from p.public_path and
      (p.public_path is not null or c.photo not like 'data:image/%')) as correct_projection;

-- Check the latest job. No row means the first run has not started.
select d.start_time, d.status, d.return_message
from cron.job_run_details d join cron.job j on j.jobid = d.jobid
where j.jobname = 'medanet-equipment-photos'
order by d.start_time desc limit 3;

-- Each unit is independent. This shows why a photograph is hidden without
-- returning private object paths, contributor identities or Vault contents.
select e.name, e.id, e.status, o.status as offer_status,
  o.photo_consent is not null as consent, e.catalog_override is not null as replacement,
  case
    when c.id is null then 'Not published'
    when c.photo like 'published/%' and c.photo = p.public_path then 'Public copy ready'
    when p.id is not null then 'Waiting for copy'
    when e.catalog_override is not null then 'Check replacement file'
    when o.photo_consent is null then 'Private - no recorded consent'
    when o.catalog_photo is null then 'Open partner dashboard to prepare legacy JPEG'
    else 'Check private JPEG and offer status'
  end as photo_status
from public.equipment e
left join public.equipment_offers o on o.id = e.offer_id
left join medanet_private.published_photos p on p.id = e.id
left join public.catalog_with_images(null,null) c on c.id = e.id
where o.photo_path is not null or e.catalog_override is not null
order by e.name;
