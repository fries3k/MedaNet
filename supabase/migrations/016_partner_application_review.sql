-- Run once as postgres in SQL Editor after 015. Installing this function
-- does not decide any pending applications or change existing records.
begin;

create function medanet_private.review_partner_application(
  p_application_id uuid, p_decision text, p_reason text default ''
)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  application public.partner_applications%rowtype;
  existing_partner text;
  new_partner text;
begin
  -- Use the administrator's own permissions, even if a future grant changes.
  if current_user <> 'postgres' then
    raise exception 'Only the database administrator can review applications.' using errcode = '42501';
  end if;

  if p_decision is null or p_decision not in ('approved', 'declined') then
    raise exception 'Choose approved or declined.';
  end if;
  if p_decision = 'declined' and coalesce(p_reason, '') !~ '\S' then
    raise exception 'Please provide a decline reason for the applicant.';
  end if;

  -- A second reviewer waits here, then sees the first reviewer's decision.
  select * into application from public.partner_applications
    where id = p_application_id for update;
  if not found then
    raise exception 'Application not found.';
  end if;
  if application.status <> 'pending' then
    raise exception 'This application has already been reviewed.';
  end if;

  select partner_id into existing_partner from public.profiles
    where id = application.user_id for update;
  if not found or existing_partner is not null then
    raise exception 'Applicant profile missing or already linked to an organization.';
  end if;

  if p_decision = 'approved' then
    -- Copy only public organization fields. The unique index from 002
    -- ignores case and repeated spaces, even during simultaneous approvals.
    insert into public.partners
      (name, city, address, pickup, hours, phone, email, categories, description, delivery)
    values
      (application.name, application.city, application.address, application.pickup,
       application.hours, application.phone, application.email, application.categories,
       application.description, application.delivery)
    on conflict do nothing returning id into new_partner;
    if not found then
      raise exception 'Organization already exists. Application remains pending.';
    end if;

    update public.profiles set partner_id = new_partner where id = application.user_id;
  end if;

  -- For a decline, new_partner stays NULL. The partial unique index allows
  -- a fresh submission while this decision remains in the applicant's history.
  update public.partner_applications
    set status = p_decision, reviewed_at = now(), partner_id = new_partner,
        reason = case when p_decision = 'declined' then btrim(p_reason) else '' end
    where id = application.id;

  return p_decision;
end;
$$;

-- No public API wrapper. The function is installed and called as postgres.
revoke all on function medanet_private.review_partner_application(uuid,text,text)
  from public, anon, authenticated, service_role;
grant execute on function medanet_private.review_partner_application(uuid,text,text) to postgres;
commit;
