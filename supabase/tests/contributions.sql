-- Read-only after 010, as the table owner. Expect all booleans true.
-- Counts vary as offers progress. No borrower or contact details are returned.
with actions as (
  select p.oid from pg_proc p where p.oid in (
    'public.offer_action(text,text,jsonb)'::regprocedure,
    'medanet_private.offer_action(text,text,jsonb)'::regprocedure
  )
), links as (
  select o.id, o.status, o.type, o.partner_id, o.available_from, o.latest_return,
    o.owner_deadline, o.photo_path, o.user_id, e.id as unit_id, e.partner_id as organization,
    e.source, e.available_from as starts, e.latest_return as ends, e.recalled, e.status as inventory_status,
    e.photo_path as inventory_photo
  from public.equipment_offers o left join public.equipment e on e.offer_id = o.id
)
select
  (select count(*) from public.equipment_offers) as offers,
  (select count(*) from links where unit_id is not null) as received_units,
  (select count(*) = 2 and bool_and(has_function_privilege('authenticated',oid,'execute')
    and not has_function_privilege('anon',oid,'execute')) from actions) as actions_restricted,
  (select count(*) = 2 and bool_and(relrowsecurity and
    not has_any_column_privilege('authenticated',oid,'INSERT, UPDATE')
    and not has_table_privilege('authenticated',oid,'DELETE')
    and not has_any_column_privilege('anon',oid,'SELECT, INSERT, UPDATE'))
    from pg_class where oid in ('public.equipment'::regclass,'public.equipment_offers'::regclass)) as protected_tables,
  exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'equipment_offers'
    and policyname = 'offers_read_owner_or_staff') as offer_read_policy,
  not exists (select id from links group by id having count(*) > 1) as one_unit_per_offer,
  not exists (select 1 from links where
    (status in ('received','recall requested','collected')) <> (unit_id is not null)
    or organization <> partner_id or source <> type
    or (status = 'recall requested' and not recalled)
    or (status = 'collected' and inventory_status <> 'archived')
    or (type = 'temporary' and unit_id is not null and
      (starts is distinct from available_from or ends is distinct from latest_return or ends >= owner_deadline))
  ) as correct_links_and_windows,
  exists (select 1 from storage.buckets where id = 'offer-photos' and public is false
    and file_size_limit = 204800
    and allowed_mime_types @> array['image/jpeg','image/png','image/webp']::text[]
    and cardinality(allowed_mime_types) = 3) as private_bucket,
  (select count(*) = 7 and count(*) filter (where permissive = 'RESTRICTIVE') = 5
    from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname in
      ('offer_upload','offer_upload_scope','offer_private','offer_download','offer_download_scope',
       'offer_no_overwrite','offer_no_delete')) as photo_policies,
  not exists (select 1 from links l where inventory_photo is not null or
    (photo_path is not null and not exists (select 1 from storage.objects s
      where s.bucket_id = 'offer-photos' and s.name = l.photo_path and s.owner_id = l.user_id::text))
  ) as private_photo_links,
  (select count(*) from storage.objects s where s.bucket_id = 'offer-photos'
    and s.name not like 'catalog/%'
    and not exists (select 1 from links l where l.photo_path = s.name)) as unlinked_uploads;
