-- MedaNet final audit after 001–017. Run as project owner in SQL Editor.
-- INFO totals vary. Expected counts are schema objects, never fixed seed totals.
-- 48 compares effective commitments using Sarajevo dates. Missed pickups remain history.
-- This checks metadata and current consistency, not live JWT behavior or file downloads.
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
  select id, photo, accepts_requests from public.catalog_with_images(null,null)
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
  ('43 Public JPEG count', (select count(*) from files where bucket_id = 'equipment-photos'), null),
  ('44 Current organizations', (select count(*) from public.partners), null),
  ('45 Current inventory including legacy and archived', (select count(*) from public.equipment), null),
  ('46 Current public listings', (select count(*) from catalogue), null),
  ('47 Missing or duplicate eligible listings', (select count(*) from public.equipment e
    where e.status in ('available','hold') and (e.catalog_group = 'curated' or
      (e.catalog_group = 'managed' and e.id like 'U-%'))
      and (select count(*) from catalogue c where c.id = e.id) <> 1), 0),
  ('48 Units with incorrect commitment blocking', (select count(*) from public.equipment e
    where medanet_private.busy(e.id) is distinct from exists (
      select 1 from public.loans l where l.equipment_id = e.id and (l.status = 'active'
        or (l.status = 'reserved' and l.return_date >= (now() at time zone 'Europe/Sarajevo')::date)))), 0),
  ('49 Recalled units accepting new requests', (select count(*) from public.equipment e
    join catalogue c on c.id = e.id where e.recalled and c.accepts_requests), 0),
  ('50 Live commitments on archived units or outside owner dates', (select count(*) from public.loans l
    join public.equipment e on e.id = l.equipment_id where (l.status = 'active'
      or (l.status = 'reserved' and l.return_date >= (now() at time zone 'Europe/Sarajevo')::date))
      and (e.status = 'archived' or (e.source = 'temporary' and
        (l.pickup_date < e.available_from or l.return_date > e.latest_return)))), 0),
  ('51 Pending extensions without active loan', (select count(*) from public.loan_extensions x
    join public.loans l on l.id = x.loan_id where x.status = 'pending' and l.status <> 'active'), 0),
  ('52 Unsafe same-day booking allowed despite recall, issue, hold or commitment',
    (select count(*) from public.equipment e cross join
      (select (now() at time zone 'Europe/Sarajevo')::date as today) d
      where (e.recalled or e.inquiry_only or e.status <> 'available' or e.catalog_group = 'legacy'
        or d.today < e.available_from or d.today > e.latest_return
        or exists (select 1 from public.loans l join public.issues i on i.loan_id = l.id
                   where l.equipment_id = e.id and i.status <> 'resolved')
        or exists (select 1 from public.loans l where l.equipment_id = e.id
          and (l.status = 'active' or (l.status = 'reserved' and d.today between l.pickup_date and l.return_date))))
      and public.equipment_available(e.id,d.today,d.today)), 0),
  ('53 Auth users marked anonymous', (select count(*) from auth.users where is_anonymous), 0),
  ('54 App roles bypassing row security', (select count(*) from pg_roles where rolname in ('anon','authenticated')
      and (rolsuper or rolbypassrls)), 0),
  ('55 Unexpected authenticated column writes', (select count(*) from app t
    join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
    where (has_column_privilege('authenticated',t.oid,a.attnum,'INSERT') and
      (t.relname <> 'partner_applications' or a.attname not in
       ('role','name','city','address','pickup','hours','phone','email','categories','description','delivery')))
      or (has_column_privilege('authenticated',t.oid,a.attnum,'UPDATE')
       and not ((t.relname = 'profiles' and a.attname in ('name','phone')) or
        (t.relname = 'partners' and a.attname in ('city','address','pickup','hours','phone','email','categories','description','delivery'))))), 0),
  ('56 Public read RPC grants including private implementations', (select count(*) from clients cross join
    (values ('public.catalog_with_images(text,text)'), ('public.equipment_available(text,date,date)'),
      ('medanet_private.catalog_rows(text,text,date,date)'), ('medanet_private.catalog_images(text,text)')) r(signature)
    where has_function_privilege(role_name,to_regprocedure(signature),'EXECUTE')), 8),
  ('57 Signed-in only implementations for lending and offers', (select count(*) from pg_proc p
    where pronamespace = 'medanet_private'::regnamespace and prosecdef
      and proname in ('lending_records','lending_action','offer_action','offer_photo_action')
      and has_function_privilege('authenticated',p.oid,'EXECUTE')
      and not has_function_privilege('anon',p.oid,'EXECUTE')), 4),
  ('58 Public application policies unexpectedly allowing all private rows', (select count(*) from pg_policies
    where schemaname = 'public' and tablename in (select relname from app)
      and tablename not in ('partners','community_posts','community_comments')
      and permissive = 'PERMISSIVE' and cmd in ('ALL','SELECT','UPDATE','DELETE')
      and coalesce(qual,'true') in ('true','(true)')), 0),
  ('59 Required database extensions', (select count(*) from pg_extension
    where extname in ('http','pg_cron','btree_gist')), 3),
  ('60 Storage upload and original read policies', (select count(*) from pg_policies where
    schemaname = 'storage' and tablename = 'objects' and permissive = 'PERMISSIVE'
    and 'authenticated' = any(roles) and ((policyname = 'offer_upload' and cmd = 'INSERT')
    or (policyname = 'offer_download' and cmd = 'SELECT'))), 2),
  ('61 Invalid application indexes', (select count(*) from pg_index where indrelid in (select oid from app)
    and (not indisvalid or not indisready)), 0),
  ('62 Overdue active loans', (select count(*) from public.loans where status = 'active'
    and return_date < (now() at time zone 'Europe/Sarajevo')::date), null),
  ('63 Pending applications', (select count(*) from public.partner_applications where status = 'pending'), null),
  ('64 Public directory reads', (select count(*) from clients
    where has_table_privilege(role_name,'public.partners','SELECT')), 2),
  ('65 Private policies with expected ownership checks', (select count(*) from pg_policies
    where schemaname = 'public' and 'authenticated' = any(roles) and
      ((policyname in ('profile_read_self','profile_edit_self','partner_edit_own','applications_read_self',
        'equipment_read_own_organization','offers_read_owner_or_staff','requests_read_borrower_or_staff')
        and qual like '%auth.uid%')
      or (policyname = 'applications_submit_pending' and with_check like '%auth.uid%' and with_check like '%pending%')
      or (policyname = 'loans_read_related_request' and qual like '%borrowing_requests%')
      or (policyname in ('extensions_read_related_loan','issues_read_related_loan') and qual like '%loans%'))), 11),
  ('66 Direct client access to private issue reporter IDs',
    (select count(*) from clients where has_column_privilege(role_name,'public.issues','user_id','SELECT')), 0),
  ('67 Recalled units inconsistent with open recall', (select count(*) from public.equipment e
    join public.equipment_offers o on e.offer_id = o.id
    where o.status <> 'collected' and e.recalled <> (o.status = 'recall requested')), 0),
  ('68 Unresolved issues on available units', (select count(distinct e.id) from public.equipment e
    join public.loans l on l.equipment_id = e.id join public.issues i on i.loan_id = l.id
    where e.status = 'available' and i.status <> 'resolved'), 0),
  ('69 Missed pickups retained in history', (select count(*) from public.loans
    where status = 'reserved' and return_date < (now() at time zone 'Europe/Sarajevo')::date), null),
  ('70 Reservation cleanup functions installed', (select count(*) from pg_proc p
    where p.pronamespace = 'medanet_private'::regnamespace and (
      (p.proname = 'busy' and p.prosrc like '%l.return_date >=%Europe/Sarajevo%')
      or (p.proname = 'inventory_action' and p.prosrc like '%unit.recalled and not exists%l.return_date between current_date and unit.latest_return%')
      or (p.proname = 'catalog_rows' and p.prosrc like '%s.ready, s.today%'))), 3)
), community_checks as (
with clients(role_name) as (values ('anon'::name), ('authenticated'::name)),
relations(rel, policy_name, visible) as (
  values
  ('public.community_posts'::regclass, 'posts_read_public',
    array['id','author_name','topic','title','body','created_at','reported']),
  ('public.community_comments'::regclass, 'comments_read_public',
    array['id','post_id','author_name','text','created_at'])
), actions(signature) as (
  values ('create_community_post(text,text,text)'), ('create_community_comment(text,text)'),
         ('report_community_post(text)')
), functions as (
  select to_regprocedure(s.schema_name || '.' || a.signature) as fn,
         s.schema_name = 'medanet_private' as elevated
  from actions a cross join (values ('public'), ('medanet_private')) s(schema_name)
), checks(label, ok) as (
  select '01 Both tables use row security and public read policies',
    bool_and(c.relrowsecurity and exists (
      select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname
        and p.policyname = r.policy_name and p.cmd = 'SELECT' and p.qual = 'true'
        and p.roles @> array['anon','authenticated']::name[]
    ))
  from relations r join pg_class c on c.oid = r.rel
  union all
  select '02 Both roles can read exactly the public fields',
    bool_and(has_column_privilege(role_name, rel, attnum, 'SELECT') = (attname::text = any(visible)))
  from relations join pg_attribute on attrelid = rel cross join clients
  where attnum > 0 and not attisdropped
  union all
  select '03 Neither role can write directly',
    bool_and(not has_any_column_privilege(role_name, rel, 'INSERT,UPDATE')
      and not has_table_privilege(role_name, rel, 'DELETE,TRUNCATE'))
  from relations cross join clients
  union all
  select '04 All three actions use invoker wrappers and protected implementations',
    count(*) = 6 and bool_and(p.prosecdef = f.elevated
      and has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and not has_function_privilege('anon', p.oid, 'EXECUTE'))
    and has_schema_privilege('authenticated','medanet_private','USAGE')
  from functions f join pg_proc p on p.oid = f.fn
  union all
  select '05 Profile lookup cannot be called directly by either role',
    bool_and(not has_function_privilege(role_name,
      to_regprocedure('medanet_private.community_author_name()'), 'EXECUTE'))
  from clients

)
select label, ok from checks
  union all select '06 Orphan-free replies', not exists (
    select 1 from public.community_comments c left join public.community_posts p on p.id = c.post_id where p.id is null)
  union all select '07 Reports consistent', not exists (
    select 1 from public.community_posts where reported <> (reported_by is not null)
      or reported <> (reporter_name is not null) or reported <> (reported_at is not null))
), review_checks as (
with review as (
  select * from pg_proc
  where oid = to_regprocedure('medanet_private.review_partner_application(uuid,text,text)')
), checks(label, ok) as (
  select '01 Private review function uses administrator permissions',
    exists (select 1 from review where not prosecdef and proowner = 'postgres'::regrole
      and has_function_privilege('postgres', oid, 'EXECUTE'))
    and not exists (select 1 from pg_proc where pronamespace = 'public'::regnamespace
      and proname = 'review_partner_application')
  union all
  select '02 No client or public execute access',
    exists (select 1 from review)
    and not exists (
      select 1 from review r cross join lateral
        aclexplode(coalesce(r.proacl, acldefault('f', r.proowner))) a
      where a.privilege_type = 'EXECUTE' and a.grantee <> r.proowner)
    and not exists (select 1 from review r cross join
      (values ('anon'::name), ('authenticated'), ('service_role')) client(role_name)
      where has_function_privilege(role_name, r.oid, 'EXECUTE'))
  union all
  select '03 Row security and application submission remain enabled',
    (select count(*) = 3 from pg_class where relrowsecurity and oid in
      ('public.profiles'::regclass, 'public.partners'::regclass, 'public.partner_applications'::regclass))
    and (select count(*) = 2 from pg_policies where schemaname = 'public'
      and tablename = 'partner_applications' and policyname in ('applications_read_self','applications_submit_pending'))
    and has_column_privilege('authenticated','public.partner_applications','name','INSERT')
  union all
  select '04 Clients cannot decide applications, create partners or assign membership',
    bool_and(not has_any_column_privilege(role_name,'public.partner_applications','UPDATE')
      and not has_column_privilege(role_name,'public.partner_applications','status','INSERT')
      and not has_column_privilege(role_name,'public.partner_applications','partner_id','INSERT')
      and not has_column_privilege(role_name,'public.profiles','partner_id','INSERT,UPDATE')
      and not has_any_column_privilege(role_name,'public.partners','INSERT'))
  from (values ('anon'::name), ('authenticated')) client(role_name)
  union all
  select '05 Organization and pending application uniqueness enforced',
    count(*) = 2 from pg_index where indisunique and indisvalid
    and indexrelid in (to_regclass('public.partners_normalized_name'), to_regclass('public.one_pending_application'))
  union all
  select '06 Approved applications match both profile and organization',
    not exists (select 1 from public.partner_applications a
      left join public.profiles p on p.id = a.user_id
      left join public.partners o on o.id = a.partner_id
      where a.status = 'approved' and (o.id is null or p.partner_id is distinct from a.partner_id
        or a.reviewed_at is null))
  union all
  select '07 Pending and declined applications have consistent decisions',
    not exists (select 1 from public.partner_applications a join public.profiles p on p.id = a.user_id
      where (a.status = 'pending' and (p.partner_id is not null or a.partner_id is not null
        or a.reviewed_at is not null or a.reason <> ''))
      -- Earlier declines may belong to a member approved after reapplying.
      or (a.status = 'declined' and (a.partner_id is not null or a.reviewed_at is null or a.reason !~ '\S')))

)
select label, ok from checks
), combined as (
  select * from results
  union all select 'Community ' || label, coalesce(ok,false)::int, 1 from community_checks
  union all select 'Partner review ' || label, coalesce(ok,false)::int, 1 from review_checks
)
select label, case when expected is null then 'INFO' when observed = expected then 'OK' else 'REVIEW' end as result,
  observed, expected from combined order by label;
