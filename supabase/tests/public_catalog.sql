-- Read only, after 008. Run as table owner. The initial seed contains 26
-- curated units and 10 legacy units. Only the Phase 3 seed check validates
-- initial statuses. Today the visible count varies with the inventory.
-- Expect every boolean below to be true, even if no units are visible.
with expected as (
  select e.id, e.partner_id, e.catalog_group,
    row_number() over (order by e.catalog_order nulls last, e.created_at desc, e.id) as position_no
  from public.equipment e
  where e.status in ('available','hold')
    and (e.catalog_group = 'curated' or (e.catalog_group = 'managed' and e.id like 'U-%'))
),
listing as (
  select * from public.public_equipment_catalog() with ordinality
),
images as (
  select * from public.catalog_with_images(null,null) with ordinality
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
  (select count(*) from public.equipment where catalog_group = 'curated') as stored_curated,
  (select count(*) from expected where catalog_group = 'curated') as visible_curated,
  (select count(*) from expected) as expected_public_units,
  (select count(*) from listing) as public_units,
  (select count(distinct partner_id) from listing) as represented_partners,
  (select count(*) from public.equipment where catalog_group = 'legacy') as legacy_units,
  (select bool_and(permitted) from access_checks) as both_roles_configured,
  not has_any_column_privilege('anon', 'public.equipment', 'select')
    and not has_any_column_privilege('anon', 'public.loans', 'select')
    and not has_any_column_privilege('anon', 'public.issues', 'select')
    and not has_any_column_privilege('anon', 'public.profiles', 'select') as private_tables_protected,
  not exists (
    select 1 from expected e
    full join listing l on l.id = e.id
    full join images i on i.id = e.id
    where l.ordinality is distinct from e.position_no or i.ordinality is distinct from e.position_no
       or l.partner_id is distinct from e.partner_id or i.partner_id is distinct from e.partner_id
  ) as visibility_order_and_partners,
  not exists (
    select 1 from public.equipment e
    where not exists (select 1 from expected x where x.id = e.id)
      and (exists (select 1 from public.public_equipment_catalog(e.id))
        or exists (select 1 from public.catalog_with_images(e.id,null))
        or exists (select 1 from public.catalog_with_images(null,e.partner_id) p where p.id = e.id)
        or public.equipment_available(e.id, current_date, current_date))
  ) as nonpublic_units_hidden,
  not exists (
    select 1 from listing l
    where (select count(*) from public.public_equipment_catalog(l.id, l.partner_id)) <> 1
       or (select count(*) from public.catalog_with_images(l.id, l.partner_id)) <> 1
       or not exists (select 1 from public.catalog_with_images(null, l.partner_id) p where p.id = l.id)
       or exists (select 1 from public.public_equipment_catalog(null, l.partner_id) p
                  where p.partner_id <> l.partner_id)
  ) as detail_and_partner_filters,
  coalesce((select bool_and(
    public.equipment_available(l.id, l.checked_on, l.checked_on) = (l.availability = 'Available today')
    and not public.equipment_available(l.id, l.checked_on - 1, l.checked_on)
    and not public.equipment_available(l.id, l.checked_on + 1, l.checked_on)
  ) from listing l), true) as date_checks;
