-- Read only. After 008 every check should be true.
-- Existing 004 RLS policies still control all table reads.
with tables as (
  select c.oid, c.relrowsecurity from pg_catalog.pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relname in
    ('equipment','equipment_offers','borrowing_requests','loans','loan_extensions','issues')
), entry_points as (
  select oid, prosecdef, proconfig from pg_catalog.pg_proc where oid in (
    'public.lending_records(boolean)'::regprocedure,
    'public.lending_action(text,text,jsonb)'::regprocedure,
    'medanet_private.lending_records(boolean)'::regprocedure,
    'medanet_private.lending_action(text,text,jsonb)'::regprocedure
  )
)
select
  (select count(*) = 6 and bool_and(relrowsecurity) from tables) as rls_enabled,
  (select bool_and(not has_any_column_privilege(role_name, oid, 'INSERT, UPDATE')
    and not has_table_privilege(role_name, oid, 'DELETE, TRUNCATE'))
    from tables cross join (values ('anon'::name), ('authenticated'::name)) as roles(role_name)) as no_direct_writes,
  (select count(*) = 4 and bool_and(has_function_privilege('authenticated', oid, 'execute')
    and not has_function_privilege('anon', oid, 'execute')
    and 'search_path=""' = any(proconfig)) from entry_points) as restricted_entry_points,
  not exists (select 1 from pg_catalog.pg_proc p
    where p.pronamespace = 'medanet_private'::regnamespace
      and p.proname in ('checked_photo','required','form_day','has_issue','busy','hold_unit','check_booking',
        'inventory_action','request_action','loan_action','issue_action','collection_action')
      and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))
  ) as internal_helpers_locked,
  exists (select 1 from pg_catalog.pg_constraint where conrelid = 'public.loans'::regclass
    and conname = 'no_overlapping_live_loans' and contype = 'x' and convalidated) as overlap_guard,
  has_function_privilege('anon','public.catalog_with_images(text,text)','execute')
    and has_function_privilege('authenticated','public.catalog_with_images(text,text)','execute')
    and exists (
      select 1 from public.equipment e
      where e.id = 'wheelchair-1' and e.partner_id = 'sarajevo-mobility-hub'
        and (e.status in ('available', 'hold')) =
          exists (select 1 from public.catalog_with_images(e.id, e.partner_id))
    )
    and not exists (select 1 from public.catalog_with_images('WC-01',null)) as public_catalog;
