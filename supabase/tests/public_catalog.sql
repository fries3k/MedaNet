-- Optional read-only checks for the Phase 3 demo immediately after migration 005.
-- Run in the SQL Editor as the table owner. Expect 26, 5, 10 and true in
-- every remaining column. Later inventory changes can change the counts.
with listing as (
  select * from public.public_equipment_catalog() with ordinality
),
legacy as (
  select id from public.equipment where catalog_group = 'legacy'
),
access_checks as (
  select
    has_schema_privilege(client, 'medanet_private', 'usage')
    and has_function_privilege(client, 'medanet_private.catalog_rows(text,text,date,date)', 'execute')
    and has_function_privilege(client, 'public.public_equipment_catalog(text,text)', 'execute')
    and has_function_privilege(client, 'public.equipment_available(text,date,date)', 'execute')
    and not has_function_privilege(client, 'medanet_private.create_auth_profile()', 'execute')
    and has_table_privilege(client, 'public.partners', 'select') as permitted
  from (values ('anon'::name), ('authenticated'::name)) roles(client)
)
select
  (select count(*) from listing) as public_units,
  (select count(distinct partner_id) from listing) as represented_partners,
  (select count(*) from legacy) as legacy_units,
  (select bool_and(permitted) from access_checks) as both_roles_configured,
  not has_any_column_privilege('anon', 'public.equipment', 'select')
    and not has_any_column_privilege('anon', 'public.loans', 'select')
    and not has_any_column_privilege('anon', 'public.issues', 'select')
    and not has_any_column_privilege('anon', 'public.profiles', 'select') as private_tables_protected,
  not exists (
    select 1 from public.equipment e
    left join listing l on l.id = e.id
    where e.catalog_group = 'curated'
      and (l.ordinality is distinct from e.catalog_order or l.partner_id is distinct from e.partner_id)
  ) as curated_order_and_partners,
  not exists (
    select 1 from legacy e
    where exists (select 1 from listing l where l.id = e.id)
       or exists (select 1 from public.public_equipment_catalog(e.id))
       or public.equipment_available(e.id, current_date, current_date)
  ) as legacy_hidden,
  not exists (
    select 1 from listing l
    where (select count(*) from public.public_equipment_catalog(l.id, l.partner_id)) <> 1
       or exists (select 1 from public.public_equipment_catalog(null, l.partner_id) p
                  where p.partner_id <> l.partner_id)
  ) as detail_and_partner_filters,
  (select bool_and(
    public.equipment_available(l.id, l.checked_on, l.checked_on) = (l.availability = 'Available today')
    and not public.equipment_available(l.id, l.checked_on - 1, l.checked_on)
    and not public.equipment_available(l.id, l.checked_on + 1, l.checked_on)
  ) from listing l) as date_checks;
