-- MedaNet 3/4. Run as the same trusted owner that created the tables.
-- Applies to NEW Auth users only. Do not copy local accounts or passwords.
begin;

-- Auth can create a profile even though clients have no INSERT permission.
-- Use only two contact fields from user-controlled metadata. Never copy roles,
-- partner IDs, review decisions or permissions from a sign-up payload.
create function medanet_private.create_auth_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  display_name text := regexp_replace(new.raw_user_meta_data ->> 'name', '^\s+|\s+$', '', 'g');
  contact_phone text := regexp_replace(new.raw_user_meta_data ->> 'phone', '^\s+|\s+$', '', 'g');
begin
  -- Dashboard-created accounts can omit these values. Treat incomplete
  -- details as missing so a malformed contact cannot block Auth sign-up.
  if length(display_name) < 2 or jsonb_typeof(new.raw_user_meta_data -> 'name') <> 'string' then
    display_name := null;
  end if;
  if jsonb_typeof(new.raw_user_meta_data -> 'phone') <> 'string'
     or contact_phone !~ '^[+()0-9 .-]+$'
     or length(regexp_replace(contact_phone, '[^0-9]', '', 'g')) < 6 then
    contact_phone := null;
  end if;

  insert into public.profiles (id, name, phone, partner_id)
  values (new.id, display_name, contact_phone, null);
  return new;
end;
$$;

-- PostgreSQL functions can inherit EXECUTE from PUBLIC. This trigger function
-- is for the Auth insert event alone, never an API or administrative endpoint.
revoke all on function medanet_private.create_auth_profile()
  from public, anon, authenticated, service_role;

create trigger medanet_after_auth_user_insert
after insert on auth.users
for each row execute function medanet_private.create_auth_profile();

commit;
