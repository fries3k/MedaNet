-- MedaNet after public-photo migration 014. Run as project owner in SQL Editor.
-- One SELECT. No sync calls, HTTP, role changes, decrypted values or raw log messages.
-- REVIEW indicates a mismatch to investigate, not permission to remove data.
-- The photo checks may briefly differ while the next scheduled run is pending.
with app as (
  select oid, relname, relrowsecurity from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r' and relname in
    ('partners','profiles','partner_applications','equipment_offers','equipment',
     'borrowing_requests','loans','loan_extensions','issues','community_posts','community_comments')
), clients(role_name) as (values ('anon'::text), ('authenticated')),
constraints_in_app as (
  select * from pg_constraint where conrelid in (select oid from app)
), actions as (
  select oid from pg_proc where pronamespace = 'public'::regnamespace
    and proname in ('lending_records','lending_action','offer_action','offer_photo_action')
), jobs as (
  select jobid, active, schedule, jobname, command from cron.job
  where jobname = 'medanet-equipment-photos' or command ilike '%sync_equipment_photos%'
), runs as (
  select status, start_time, end_time from cron.job_run_details
  where jobid in (select jobid from jobs) and start_time >= now() - interval '24 hours'
), files as (
  select bucket_id, name, owner_id, metadata, created_at from storage.objects
  where bucket_id in ('offer-photos','equipment-photos')
), private_refs as (
  select photo_path as path, user_id::text as uploader from public.equipment_offers where photo_path is not null
  union all select catalog_photo, null from public.equipment_offers where catalog_photo is not null
  union all select catalog_override, null from public.equipment where catalog_override is not null
), linked as (
  select o.id, o.status, o.type, e.id as unit, e.status as unit_status,
    o.partner_id is distinct from e.partner_id or o.type is distinct from e.source
      or (o.type = 'temporary' and (o.available_from is distinct from e.available_from
        or o.latest_return is distinct from e.latest_return or e.latest_return >= o.owner_deadline)) as mismatch
  from public.equipment_offers o left join public.equipment e on e.offer_id = o.id
), catalogue as (
  select id, photo from public.catalog_with_images(null,null)
), desired as (
  select * from medanet_private.published_photos
), results(label, observed, expected) as (values
  ('01 Application tables with RLS', (select count(*) from app where relrowsecurity), 11),
  ('02 Application policies', (select count(*) from pg_policy where polrelid in (select oid from app)), 14),
  ('03 Primary keys', (select count(*) from constraints_in_app where contype = 'p'), 11),
  ('04 Valid foreign keys', (select count(*) from constraints_in_app where contype = 'f' and convalidated), 19),
  ('05 Unvalidated constraints', (select count(*) from constraints_in_app where not convalidated), 0),
  ('06 Reservation overlap protection', (select count(*) from constraints_in_app
    where contype = 'x' and conname = 'no_overlapping_live_loans'), 1),
  ('07 Active uniqueness indexes', (select count(*) from pg_index i join pg_class c on c.oid = i.indexrelid
    where i.indrelid in (select oid from app) and i.indisunique and i.indisvalid and c.relname in
    ('one_pending_application','one_matching_pending_offer','one_matching_pending_request',
     'one_active_loan_per_unit','one_pending_extension','one_offer_per_photo','partners_normalized_name')), 7),
  ('08 Active signup triggers', (select count(*) from pg_trigger where tgrelid = 'auth.users'::regclass
    and tgfoid = to_regprocedure('medanet_private.create_auth_profile()') and tgenabled in ('O','A')), 1),
  ('09 Unexpected application triggers', (select count(*) from pg_trigger
    where tgrelid in (select oid from app) and not tgisinternal), 0),
  ('10 Auth users missing profiles', (select count(*) from auth.users u
    where not exists (select 1 from public.profiles p where p.id = u.id)), 0),
  ('11 Anonymous reads of private tables', (select count(*) from app
    where relname not in ('partners','community_posts','community_comments')
      and has_any_column_privilege('anon',oid,'SELECT')), 0),
  ('12 Direct client writes to protected records', (select count(*) from app cross join clients
    where has_table_privilege(role_name,oid,'DELETE,TRUNCATE')
      or (relname not in ('partners','profiles','partner_applications') and
        has_any_column_privilege(role_name,oid,'INSERT,UPDATE'))
      or (role_name = 'anon' and has_any_column_privilege(role_name,oid,'INSERT,UPDATE'))), 0),
  ('13 Role or application escalation grants', (has_column_privilege('authenticated','public.profiles','partner_id','INSERT,UPDATE')
    or has_any_column_privilege('authenticated','public.partner_applications','UPDATE')
    or has_column_privilege('authenticated','public.partner_applications','status','INSERT')
    or has_column_privilege('authenticated','public.partner_applications','partner_id','INSERT'))::int, 0),
  ('14 Authenticated-only action endpoints', (select count(*) from actions
    where has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('anon',oid,'EXECUTE')), 4),
  ('15 Client access to privileged helpers or photo mapping', (select count(*) from clients
    where has_function_privilege(role_name,'medanet_private.sync_equipment_photos()','EXECUTE')
       or has_any_column_privilege(role_name,'medanet_private.published_photos','SELECT')
       or has_schema_privilege(role_name,'medanet_private','CREATE')
       or exists (select 1 from pg_proc p where p.pronamespace = 'medanet_private'::regnamespace
         and p.proname not in ('catalog_rows','catalog_images')
         -- Only the three exact signed-in Community actions are added by 015.
         and (role_name = 'anon' or (
           p.proname not in ('lending_records','lending_action','offer_action','offer_photo_action')
           and p.oid is distinct from to_regprocedure('medanet_private.create_community_post(text,text,text)')::oid
           and p.oid is distinct from to_regprocedure('medanet_private.create_community_comment(text,text)')::oid
           and p.oid is distinct from to_regprocedure('medanet_private.report_community_post(text)')::oid))
         and has_function_privilege(role_name,p.oid,'EXECUTE'))), 0),
  ('16 Required Vault entries present', (select count(*) from vault.secrets
    where name in ('medanet_url','medanet_storage_key')), 2),
  ('17 Client access to Vault data or mutation functions', (select count(*) from clients
    where has_schema_privilege(role_name,'vault','USAGE') and (
      has_any_column_privilege(role_name,'vault.decrypted_secrets','SELECT')
      or has_any_column_privilege(role_name,'vault.secrets','SELECT,INSERT,UPDATE')
      or has_table_privilege(role_name,'vault.secrets','DELETE')
      or exists (select 1 from pg_proc p where p.pronamespace = 'vault'::regnamespace
        and p.proname in ('create_secret','update_secret') and has_function_privilege(role_name,p.oid,'EXECUTE')))), 0),
  ('18 Obsolete private download objects', (select count(*) from pg_proc where pronamespace = 'medanet_private'::regnamespace
    and proname in ('visible_photo','catalog_download')) + (select count(*) from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'catalog_photo_download'), 0),
  ('19 Correct bucket visibility and limits', (select count(*) from storage.buckets
    where file_size_limit = 204800 and ((id = 'offer-photos' and not public
      and allowed_mime_types @> array['image/jpeg','image/png','image/webp'] and cardinality(allowed_mime_types) = 3)
      or (id = 'equipment-photos' and public and allowed_mime_types = array['image/jpeg']))), 2),
  ('20 Storage objects protected by RLS', (select count(*) from pg_class
    where oid = 'storage.objects'::regclass and relrowsecurity), 1),
  ('21 Restrictive Storage guards', (select count(*) from pg_policies where schemaname = 'storage'
    and tablename = 'objects' and permissive = 'RESTRICTIVE' and (
      (policyname = 'equipment_photos_server_only' and cmd = 'ALL' and roles @> array['anon','authenticated']::name[]
        and qual like '%equipment-photos%' and with_check like '%equipment-photos%')
      or (policyname = 'offer_private' and cmd = 'SELECT' and 'anon' = any(roles) and qual like '%offer-photos%')
      or (policyname = 'offer_download_scope' and cmd = 'SELECT' and 'authenticated' = any(roles)
          and qual like '%equipment_offers%' and qual like '%photo_path%')
      or (policyname = 'offer_no_overwrite' and cmd = 'UPDATE')
      or (policyname = 'offer_no_delete' and cmd = 'DELETE')
      or (policyname = 'offer_upload_scope' and cmd = 'INSERT' and with_check like '%auth.uid%'))), 6),
  ('22 Photo sync jobs including duplicates', (select count(*) from jobs), 1),
  ('23 Active 10-second sync job', (select count(*) from jobs where active and schedule = '10 seconds'
    and jobname = 'medanet-equipment-photos' and btrim(command) = 'select medanet_private.sync_equipment_photos()'), 1),
  ('24 Successful sync within two minutes', (exists (select 1 from runs
    where status = 'succeeded' and end_time >= now() - interval '2 minutes'))::int, 1),
  ('25 Failed runs in last 24 hours', (select count(*) from runs where status = 'failed'), 0),
  ('26 Successful runs in last 24 hours', (select count(*) from runs where status = 'succeeded'), null),
  ('27 Completed runs exceeding 10 seconds in last 24 hours', (select count(*) from runs
    where end_time - start_time > interval '10 seconds'), 0),
  ('28 Broken offer links or owner windows', (select count(*) from linked where
    (status in ('received','recall requested','collected')) <> (unit is not null)
    or (unit is not null and mismatch) or (status = 'collected' and unit_status <> 'archived')), 0),
  ('29 Offers linked to multiple units', (select count(*) from (select id from linked group by id having count(*) > 1) d), 0),
  ('30 Duplicate pending offer groups', (select count(*) from (select 1 from public.equipment_offers
    where status = 'pending' group by user_id,partner_id,name,model,type having count(*) > 1) d), 0),
  ('31 Requests with wrong loan count', (select count(*) from public.borrowing_requests r where
    (select count(*) from public.loans l where l.request_id = r.id and l.equipment_id = r.equipment_id)
    <> case when r.status = 'approved' then 1 else 0 end), 0),
  ('32 Overlapping reservations or active loans', (select count(*) from public.loans a
    join public.loans b on a.equipment_id = b.equipment_id and a.id < b.id
    where a.status in ('reserved','active') and b.status in ('reserved','active')
      and a.pickup_date <= b.return_date and b.pickup_date <= a.return_date), 0),
  ('33 Missing private files or wrong original owner', (select count(*) from private_refs r
    left join files f on f.bucket_id = 'offer-photos' and f.name = r.path
    where f.name is null or (r.uploader is not null and f.owner_id is distinct from r.uploader)), 0),
  ('34 Duplicate private file references', (select count(*) - count(distinct path) from private_refs), 0),
  ('35 Unlinked private originals older than one hour', (select count(*) from files f
    where bucket_id = 'offer-photos' and name not like 'catalog/%' and created_at < now() - interval '1 hour'
    and not exists (select 1 from private_refs r where r.path = f.name)), 0),
  ('36 Unlinked private JPEGs older than one hour', (select count(*) from files f
    where bucket_id = 'offer-photos' and name like 'catalog/%' and created_at < now() - interval '1 hour'
    and not exists (select 1 from private_refs r where r.path = f.name)), 0),
  ('37 Published copies lacking authorization', (select count(*) from desired p
    join public.equipment e on e.id = p.id left join public.equipment_offers o on o.id = e.offer_id
    where e.status not in ('available','hold') or (e.offer_id is not null and o.status not in ('received','recall requested'))
      or p.source_path is distinct from coalesce(e.catalog_override, case when o.photo_consent is not null then o.catalog_photo end)
      or p.source_path = o.photo_path or p.source_path not like 'catalog/%'), 0),
  ('38 Public files no longer expected', (select count(*) from files f where bucket_id = 'equipment-photos'
    and not exists (select 1 from desired p where p.public_path = f.name)), 0),
  ('39 Expected public files missing or wrong size or type', (select count(*) from desired p
    join files src on src.bucket_id = 'offer-photos' and src.name = p.source_path
    left join files dst on dst.bucket_id = 'equipment-photos' and dst.name = p.public_path
    where dst.name is null or dst.metadata->>'mimetype' is distinct from 'image/jpeg'
      or dst.metadata->>'size' is distinct from src.metadata->>'size'), 0),
  ('40 Catalogue projection mismatches', (select count(*) from catalogue c
    full join desired p on p.id = c.id left join public.equipment e on e.id = c.id
    where c.photo is distinct from p.public_path and
      (p.public_path is not null or (e.source = 'stock' and c.photo like 'data:image/%' and c.photo = e.photo_path) is not true)), 0),
  ('41 Public listings with legacy or hidden status', (select count(*) from catalogue c
    join public.equipment e on e.id = c.id where e.catalog_group = 'legacy' or e.status not in ('available','hold')), 0),
  ('42 Authorized published offers awaiting a prepared JPEG', (select count(*) from catalogue c
    join public.equipment e on e.id = c.id join public.equipment_offers o on o.id = e.offer_id
    where e.catalog_override is null and o.photo_consent is not null and not exists
      (select 1 from desired p where p.id = e.id)), 0),
  ('43 Public JPEG count', (select count(*) from files where bucket_id = 'equipment-photos'), null)
)
select label, case when expected is null then 'INFO' when observed = expected then 'OK' else 'REVIEW' end as result,
  observed, expected from results order by label;
