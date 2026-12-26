-- Read-only. Run as project owner after 015. No account or discussion data is printed.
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
  union all
  select '06 Four original fictional discussions preserved', count(*) = 4
  from public.community_posts where author_id is null and id in ('p1','p2','p3','p4')
  union all
  select '07 Four original fictional replies still linked', count(*) = 4
  from public.community_comments where author_id is null
    and (id,post_id) in (('c1','p1'),('c2','p2'),('c3','p2'),('c4','p4'))
  union all
  select '08 No orphan comments', not exists (
    select 1 from public.community_comments c left join public.community_posts p on p.id = c.post_id
    where p.id is null)
  union all
  select '09 Report flags agree with private report details', not exists (
    select 1 from public.community_posts
    where reported <> (reported_by is not null) or reported <> (reporter_name is not null)
       or reported <> (reported_at is not null))
)
select label, case when ok then 'PASS' else 'REVIEW' end as result from checks order by label;
