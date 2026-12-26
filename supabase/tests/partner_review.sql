-- Read-only. Run as postgres after 016. No application contents or IDs are returned.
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
  union all
  select '08 Five seeded partner IDs still present', count(*) = 5 from public.partners
    where id in ('sarajevo-mobility-hub','mostar-community-care','tuzla-care-corner',
      'banja-luka-home-aid','zenica-neighbourhood-point')
)
select label, case when ok then 'PASS' else 'REVIEW' end as result from checks order by label;
