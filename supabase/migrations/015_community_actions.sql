-- Phase 7. Apply once after 014. Keep the public read policies and column
-- grants from 004. Only these signed-in actions can change Community data.
begin;

-- Capture the current profile name at the time of the action. Never accept
-- an author, reporter, timestamp or account role from a browser.
create function medanet_private.community_author_name()
returns text language plpgsql stable security invoker set search_path = '' as $$
declare
  display_name text;
begin
  if auth.uid() is null or auth.jwt()->>'is_anonymous' = 'true' then
    raise exception 'Please sign in again.' using errcode = '42501';
  end if;
  select name into display_name from public.profiles where id = auth.uid();
  if display_name is null or display_name !~ '\S' then
    raise exception 'Please complete your profile name before posting, commenting or reporting.';
  end if;
  return display_name;
end;
$$;

create function medanet_private.create_community_post(p_topic text, p_title text, p_body text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  author text := medanet_private.community_author_name();
begin
  if coalesce(p_title,'') !~ '\S' or coalesce(p_body,'') !~ '\S' then
    raise exception 'Please fill in a title and your message.';
  end if;
  -- The table constraint from 002 is the authoritative list of topics.
  insert into public.community_posts(author_id, author_name, topic, title, body)
  values (auth.uid(), author, p_topic, btrim(p_title), btrim(p_body));
exception when check_violation or not_null_violation then
  raise exception 'Please check your topic, title and message.';
end;
$$;

create function medanet_private.create_community_comment(p_post_id text, p_text text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  author text := medanet_private.community_author_name();
begin
  if coalesce(p_text,'') !~ '\S' then
    raise exception 'Please write a comment.';
  end if;
  -- Append just one reply. Concurrent comments cannot replace each other.
  insert into public.community_comments(post_id, author_id, author_name, text)
  values (p_post_id, auth.uid(), author, btrim(p_text));
exception when foreign_key_violation or not_null_violation then
  raise exception 'Discussion not found.';
end;
$$;

create function medanet_private.report_community_post(p_post_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  reporter text := medanet_private.community_author_name();
begin
  -- Only the first report sets the private details. Repeated requests
  -- succeed without overwriting them. The discussion stays public.
  update public.community_posts
  set reported = true, reported_by = auth.uid(), reporter_name = reporter, reported_at = now()
  where id = p_post_id and not reported;
  if not found and not exists (select 1 from public.community_posts where id = p_post_id) then
    raise exception 'Discussion not found.';
  end if;
end;
$$;

-- Match the other MedaNet RPCs. The Data API exposes only the invoker
-- wrappers. Keep medanet_private outside the exposed schemas.
create function public.create_community_post(p_topic text, p_title text, p_body text)
returns void language sql security invoker set search_path = '' as $$
  select medanet_private.create_community_post(p_topic, p_title, p_body);
$$;
create function public.create_community_comment(p_post_id text, p_text text)
returns void language sql security invoker set search_path = '' as $$
  select medanet_private.create_community_comment(p_post_id, p_text);
$$;
create function public.report_community_post(p_post_id text)
returns void language sql security invoker set search_path = '' as $$
  select medanet_private.report_community_post(p_post_id);
$$;

revoke all on function medanet_private.community_author_name(),
  medanet_private.create_community_post(text,text,text), public.create_community_post(text,text,text),
  medanet_private.create_community_comment(text,text), public.create_community_comment(text,text),
  medanet_private.report_community_post(text), public.report_community_post(text)
  from public, anon, authenticated, service_role;

grant execute on function
  medanet_private.create_community_post(text,text,text), public.create_community_post(text,text,text),
  medanet_private.create_community_comment(text,text), public.create_community_comment(text,text),
  medanet_private.report_community_post(text), public.report_community_post(text)
  to authenticated;
commit;
