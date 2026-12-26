-- Run after 001 through 004 in the SQL Editor. This one SELECT reads only
-- PostgreSQL metadata. No user data, simulated logins or test writes are needed.
-- Expect 12 tables with RLS on, 15 policies, a live Auth trigger and btree_gist.
-- Inspect the actual permissions below. RLS further limits which rows are visible.
with expected (table_name) as (
  values ('partners'), ('profiles'), ('partner_applications'),
         ('equipment_offers'), ('equipment'), ('borrowing_requests'),
         ('loans'), ('loan_extensions'), ('issues'), ('ratings'),
         ('community_posts'), ('community_comments')
),
targets as (
  select e.table_name, c.oid as table_oid, c.relrowsecurity as rls_enabled
  from expected e
  left join pg_class c on c.relname = e.table_name
    and c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
),
-- has_column_privilege also accounts for a grant on the entire table.
-- Show the exact allowed columns so even an unexpected single-column grant shows up.
access_list as (
  select t.table_name, t.table_oid, r.role_name,
    string_agg(a.attname, ', ' order by a.attnum) filter (
      where has_column_privilege(r.role_name, t.table_oid, a.attnum, 'SELECT')
    ) as readable,
    string_agg(a.attname, ', ' order by a.attnum) filter (
      where has_column_privilege(r.role_name, t.table_oid, a.attnum, 'INSERT')
    ) as insertable,
    string_agg(a.attname, ', ' order by a.attnum) filter (
      where has_column_privilege(r.role_name, t.table_oid, a.attnum, 'UPDATE')
    ) as editable
  from targets t
  join pg_attribute a on a.attrelid = t.table_oid and a.attnum > 0 and not a.attisdropped
  cross join (values ('anon'::name), ('authenticated'::name), ('service_role'::name)) r(role_name)
  group by t.table_name, t.table_oid, r.role_name
),
checks as (
  select '1. Table' as section, table_name as object_name,
    case when table_oid is null then 'MISSING'
         when rls_enabled then 'RLS enabled' else 'WARNING: RLS disabled' end as details
  from targets

  union all
  select '2. Constraint', t.table_name || '.' || c.conname,
    case when c.convalidated then '' else 'NOT VALIDATED: ' end || pg_get_constraintdef(c.oid, true)
  from targets t join pg_constraint c on c.conrelid = t.table_oid

  union all
  select '3. Index', t.table_name || '.' || i.indexrelid::regclass::text,
    case when i.indisvalid then '' else 'INVALID: ' end || pg_get_indexdef(i.indexrelid)
  from targets t join pg_index i on i.indrelid = t.table_oid

  union all
  select '4. Policy', p.tablename || '.' || p.policyname,
    format('%s %s TO %s | USING %s | WITH CHECK %s',
           p.permissive, p.cmd, p.roles, coalesce(p.qual, '-'), coalesce(p.with_check, '-'))
  from pg_policies p join targets t on t.table_name = p.tablename
  where p.schemaname = 'public'

  union all
  -- Expect no client DELETE or TRUNCATE. The only client writes should be
  -- authenticated INSERT on application fields and UPDATE on contact/directory fields.
  select '5. Permissions', table_name || ' / ' || role_name,
    format('SELECT [%s] | INSERT [%s] | UPDATE [%s] | DELETE %s | TRUNCATE %s',
           coalesce(readable, '-'), coalesce(insertable, '-'), coalesce(editable, '-'),
           has_table_privilege(role_name, table_oid, 'DELETE'),
           has_table_privilege(role_name, table_oid, 'TRUNCATE'))
  from access_list

  union all
  select '6. Setup', 'btree_gist',
    coalesce((select extversion from pg_extension where extname = 'btree_gist'), 'MISSING')

  union all
  -- Expect security definer = t, an empty search_path and both EXECUTE values = f.
  select '6. Setup', 'medanet_private.create_auth_profile()',
    coalesce((
      select format('Security definer %s | settings %s | anon EXECUTE %s | authenticated EXECUTE %s',
                    p.prosecdef, p.proconfig,
                    has_function_privilege('anon', p.oid, 'EXECUTE'),
                    has_function_privilege('authenticated', p.oid, 'EXECUTE'))
      from pg_proc p
      where p.oid = to_regprocedure('medanet_private.create_auth_profile()')
    ), 'MISSING')

  union all
  select '6. Setup', 'Auth signup trigger',
    coalesce((
      select case when t.tgenabled in ('O', 'A') then 'Enabled: ' else 'CHECK TRIGGER: ' end
             || pg_get_triggerdef(t.oid, true)
      from pg_trigger t
      where t.tgrelid = 'auth.users'::regclass
        and t.tgname = 'medanet_after_auth_user_insert'
        and t.tgfoid = to_regprocedure('medanet_private.create_auth_profile()')
    ), 'MISSING')
)
select section, object_name, details
from checks
order by section, object_name;
