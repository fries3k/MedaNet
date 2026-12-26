-- Phase 5, part 2. Each RPC is a single transaction. The entry point below
-- authorizes by the signed-in profile, locks one unit, then runs one action.
-- These internal helpers have no client grants. No direct table writes or
-- changes to existing RLS policies are needed.
begin;

create function medanet_private.required(v jsonb, field_name text, label text)
returns text language plpgsql immutable set search_path = '' as $$
declare
  value text := regexp_replace(v ->> field_name, '^\s+|\s+$', '', 'g');
begin
  if jsonb_typeof(v -> field_name) is distinct from 'string' or coalesce(value, '') = '' then
    raise exception 'Enter %.', label;
  end if;
  return value;
end;
$$;

create function medanet_private.form_day(value text)
returns date language plpgsql immutable set search_path = '' as $$
begin
  if value is null or value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'Choose a valid date.';
  end if;
  return value::date;
exception when datetime_field_overflow or invalid_datetime_format then
  raise exception 'Choose a valid date.';
end;
$$;

create function medanet_private.has_issue(unit_id text)
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.issues i join public.loans l on l.id = i.loan_id
    where l.equipment_id = unit_id and i.status <> 'resolved');
$$;

create function medanet_private.busy(unit_id text)
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.loans l where l.equipment_id = unit_id
    and l.status in ('reserved', 'active'));
$$;

create function medanet_private.hold_unit(unit_id text, reason text)
returns void language sql set search_path = '' as $$
  update public.equipment set status = 'hold', hold_reason = reason,
    inspected = false, cleaned = false where id = unit_id;
$$;

-- Existing reservations can start in the past, and legacy requests already
-- exist. Extensions skip only their own loan. The GiST exclusion constraint
-- remains the final safeguard against overlapping reservations.
create function medanet_private.check_booking(
  unit public.equipment, starts date, ends date, except_loan text default null
) returns void language plpgsql set search_path = '' as $$
begin
  if unit.status <> 'available' or unit.inquiry_only or unit.recalled
     or medanet_private.has_issue(unit.id) then
    raise exception 'This item is unavailable or on hold.';
  end if;
  if not isfinite(starts) or not isfinite(ends) or ends < current_date or starts > ends
     or starts < unit.available_from or ends > unit.latest_return then
    raise exception 'These dates have passed or fall outside the lending window.';
  end if;
  if exists (select 1 from public.loans l where l.equipment_id = unit.id
      and l.id is distinct from except_loan and l.status in ('reserved', 'active')
      and ((l.status = 'active' and l.return_date < current_date)
        or (starts <= l.return_date and ends >= l.pickup_date))) then
    raise exception 'These dates conflict with an existing loan. Choose other dates or another item.';
  end if;
end;
$$;

create function medanet_private.inventory_action(
  org text, unit public.equipment, action_name text, v jsonb
) returns void language plpgsql set search_path = '' as $$
declare
  item_name text;
  item_category text;
  item_condition text;
  specialist boolean;
  changed boolean;
begin
  if action_name <> 'add' and unit.status = 'archived' then raise exception 'This unit is archived.'; end if;
  if action_name in ('add', 'edit') then
    item_name := medanet_private.required(v, 'name', 'an item name');
    item_category := medanet_private.required(v, 'category', 'a category');
    item_condition := medanet_private.required(v, 'condition', 'the condition');
    specialist := (item_name || ' ' || item_category) ~* 'hospital[ -]?beds?|patient[ -]?lifts?'
      or coalesce(v -> 'inquiryOnly' = 'true'::jsonb, false);
    if action_name = 'add' then
      insert into public.equipment (partner_id, name, category, condition, model, size, accessories,
        inquiry_only, availability_notes, delivery_notes, photo_path)
      values (org, item_name, item_category, item_condition, coalesce(v->>'model',''),
        coalesce(v->>'size',''), coalesce(v->>'accessories',''), specialist,
        coalesce(v->>'availabilityNotes',''), coalesce(v->>'deliveryNotes',''),
        medanet_private.checked_photo(v->>'photo'));
    else
      changed := item_condition <> unit.condition or coalesce(v->>'accessories','') <> unit.accessories;
      if (changed or specialist) and medanet_private.busy(unit.id) then
        raise exception 'Honor existing reservations before changing availability or condition.';
      end if;
      if changed then perform medanet_private.hold_unit(unit.id, 'Details changed. Inspect again before publication.'); end if;
      update public.equipment set name = item_name, category = item_category, condition = item_condition,
        model = coalesce(v->>'model',''), size = coalesce(v->>'size',''), inquiry_only = specialist,
        accessories = coalesce(v->>'accessories',''), availability_notes = coalesce(v->>'availabilityNotes',''),
        delivery_notes = coalesce(v->>'deliveryNotes','') where id = unit.id;
    end if;
  elsif action_name = 'hold' then
    perform medanet_private.hold_unit(unit.id, medanet_private.required(v,'reason','a hold reason'));
  elsif action_name = 'archive unit' then
    if medanet_private.busy(unit.id) or medanet_private.has_issue(unit.id) or unit.source = 'temporary' then
      raise exception 'Resolve open issues, finish commitments and return temporary items to the owner first.';
    end if;
    update public.equipment set status = 'archived' where id = unit.id;
  else
    if unit.recalled or medanet_private.has_issue(unit.id) or unit.status = 'available'
       or exists (select 1 from public.loans where equipment_id = unit.id and status = 'active') then
      raise exception 'This unit cannot be prepared now.';
    end if;
    if action_name = 'inspect' and not unit.inspected then
      update public.equipment set inspected = true, inspection_date = current_date,
        inspection_notes = medanet_private.required(v,'notes','inspection findings') where id = unit.id;
    elsif action_name = 'clean' and unit.inspected and not unit.cleaned then
      update public.equipment set cleaned = true, cleaned_date = current_date where id = unit.id;
    elsif action_name = 'publish' and unit.inspected and unit.cleaned then
      if current_date > unit.latest_return then raise exception 'The owner’s lending window has ended.'; end if;
      update public.equipment set status = 'available', hold_reason = null where id = unit.id;
    else
      raise exception 'Check the inspection and cleaning status before continuing.';
    end if;
  end if;
end;
$$;

create function medanet_private.request_action(
  unit public.equipment, action_name text, ref text, v jsonb
) returns void language plpgsql set search_path = '' as $$
declare
  req public.borrowing_requests;
  starts date;
  ends date;
begin
  if action_name = 'request' then
    starts := medanet_private.form_day(v->>'pickupDate');
    ends := medanet_private.form_day(v->>'returnDate');
    if v->'terms' is distinct from 'true'::jsonb then raise exception 'Accept the loan terms.'; end if;
    -- The same public predicate as the date picker, after locking the unit.
    if not public.equipment_available(unit.id, starts, ends) then
      raise exception 'Not available for the selected dates. Try another date range.';
    end if;
    insert into public.borrowing_requests (user_id,equipment_id,pickup_date,return_date,
      contact_name,contact_email,contact_phone,terms)
    values (auth.uid(),unit.id,starts,ends,
      medanet_private.required(v->'contact','name','a contact name'),
      medanet_private.required(v->'contact','email','a contact email'),
      medanet_private.required(v->'contact','phone','a contact phone number'),true);
    return;
  end if;
  select * into strict req from public.borrowing_requests where id = ref and equipment_id = unit.id for update;
  if req.status <> 'pending' then raise exception 'This request was already handled.'; end if;
  if action_name = 'cancel' then
    update public.borrowing_requests set status = 'canceled', decided_at = now() where id = ref;
  elsif action_name = 'decline' then
    update public.borrowing_requests set status = 'declined', decided_at = now(),
      reason = medanet_private.required(v,'reason','a reason and alternatives') where id = ref;
  elsif action_name = 'approve' then
    if req.user_id = auth.uid() then raise exception 'You cannot approve your own request.' using errcode = '42501'; end if;
    if not req.terms then raise exception 'The borrower must accept the terms first.'; end if;
    perform medanet_private.check_booking(unit, req.pickup_date, req.return_date);
    insert into public.loans(request_id,equipment_id,pickup_date,return_date)
    values (ref,unit.id,req.pickup_date,req.return_date);
    update public.borrowing_requests set status = 'approved', decided_at = now() where id = ref;
  end if;
exception when unique_violation then
  raise exception 'Request already pending or reserved.';
end;
$$;

create function medanet_private.loan_action(
  unit public.equipment, action_name text, ref text, v jsonb
) returns void language plpgsql set search_path = '' as $$
declare
  loan public.loans;
  pending public.loan_extensions;
  proposed date;
  approving boolean := action_name = 'approve extension';
begin
  select * into strict loan from public.loans where id = ref and equipment_id = unit.id for update;
  select * into pending from public.loan_extensions where loan_id = ref and status = 'pending' for update;
  if action_name = 'extend' then
    if loan.status <> 'active' or pending.id is not null or unit.recalled then
      raise exception 'An extension is unavailable.';
    end if;
    proposed := medanet_private.form_day(v->>'date');
    if proposed <= loan.return_date or proposed <= current_date then raise exception 'Choose a later return date.'; end if;
    if proposed > unit.latest_return then raise exception 'This exceeds the owner’s deadline.'; end if;
    insert into public.loan_extensions(loan_id,requested_date,reason)
    values (ref,proposed,medanet_private.required(v,'reason','an extension reason'));
  elsif action_name in ('approve extension','decline extension') then
    -- A stale dashboard must not decide a different, newer extension.
    if loan.status <> 'active' or pending.id is null or pending.id::text is distinct from v->>'extensionId' then
      raise exception 'This extension is no longer pending.';
    end if;
    if approving then
      if exists (select 1 from public.borrowing_requests where id = loan.request_id and user_id = auth.uid()) then
        raise exception 'You cannot approve your own extension.' using errcode = '42501';
      end if;
      if pending.requested_date <= greatest(current_date, loan.return_date) then raise exception 'Choose a later return date.'; end if;
      perform medanet_private.check_booking(unit,loan.pickup_date,pending.requested_date,loan.id);
      update public.loans set return_date = pending.requested_date where id = ref;
    end if;
    update public.loan_extensions set status = case when approving then 'approved' else 'declined' end,
      decision = medanet_private.required(v,'decision','a decision reason'), decided_at = current_date
      where id = pending.id;
  elsif action_name = 'pickup' then
    if loan.status <> 'reserved' or current_date not between loan.pickup_date and loan.return_date then
      raise exception 'Pickup must be within the reserved dates.';
    end if;
    -- Recall pauses NEW bookings and extensions. As in the original workflow,
    -- an existing commitment can be honored before owner collection.
    if unit.status <> 'available' or medanet_private.has_issue(unit.id)
       or exists (select 1 from public.loans where equipment_id = unit.id and status = 'active') then
      raise exception 'This unit is on hold or still out.';
    end if;
    update public.loans set status = 'active', actual_pickup_date = current_date,
      pickup_condition = medanet_private.required(v,'condition','the condition'),
      pickup_accessories = medanet_private.required(v,'accessories','the accessories') where id = ref;
  elsif action_name = 'return' then
    if loan.status <> 'active' then raise exception 'Only active loans can be returned.'; end if;
    update public.loans set status = 'returned', actual_return_date = current_date,
      return_condition = medanet_private.required(v,'condition','the return condition'),
      return_accessories = medanet_private.required(v,'accessories','the returned accessories'),
      return_differences = medanet_private.required(v,'differences','differences or “None”')
      where id = ref returning * into loan;
    update public.loan_extensions set status = 'closed on return' where id = pending.id;
    update public.equipment set condition = loan.return_condition, accessories = loan.return_accessories where id = unit.id;
    perform medanet_private.hold_unit(unit.id, 'Returned. Inspect and clean before lending again.');
  elsif action_name = 'archive loan' then
    if loan.status <> 'returned' or loan.archived then raise exception 'Only completed loans can be archived.'; end if;
    update public.loans set archived = true where id = ref;
  end if;
end;
$$;

create function medanet_private.issue_action(
  unit public.equipment, action_name text, ref text, v jsonb
) returns void language plpgsql set search_path = '' as $$
declare
  loan public.loans;
  details text;
  kind text;
begin
  if action_name in ('report','staff report') then
    select * into strict loan from public.loans where id = ref and equipment_id = unit.id;
    if unit.status = 'archived' or loan.archived or (action_name = 'report' and loan.status <> 'active') then
      raise exception 'This loan or unit is closed.';
    end if;
    details := medanet_private.required(v,'notes','issue details');
    kind := medanet_private.required(v,'type','the issue type');
    if kind not in ('Damage','Missing parts','Return problem') then raise exception 'Choose an issue type.'; end if;
    if exists (select 1 from public.issues where loan_id = ref and user_id = auth.uid()
      and notes = details and status <> 'resolved') then raise exception 'This issue was already reported.'; end if;
    insert into public.issues(loan_id,user_id,type,notes,photo_path)
    values (ref, auth.uid(), kind, details, medanet_private.checked_photo(v->>'photo'));
    perform medanet_private.hold_unit(unit.id, 'Issue reported. Resolve and inspect before lending.');
  else
    if action_name = 'resolve' then
      update public.issues set status = 'resolved', updated_at = now(),
        outcome = medanet_private.required(v,'notes','the resolution') where id = ref and status <> 'resolved';
    else
      update public.issues set status = 'in review', updated_at = now(),
        review_notes = medanet_private.required(v,'notes','a review update') where id = ref and status <> 'resolved';
    end if;
    if not found then raise exception 'Already resolved.'; end if;
    -- Resolution does not publish the unit. It still needs preparation.
  end if;
end;
$$;

-- Only existing, linked temporary units. Local offer IDs or ownership claims
-- never authorize inventory changes. Offer submission/review stays separate.
create function medanet_private.collection_action(
  unit public.equipment, action_name text, v jsonb
) returns void language plpgsql set search_path = '' as $$
declare
  offer public.equipment_offers;
begin
  select * into strict offer from public.equipment_offers where id = unit.offer_id for update;
  if action_name = 'recall' then
    if offer.status <> 'received' then raise exception 'Collection has already been requested or is unavailable.'; end if;
    update public.equipment_offers set status = 'recall requested', recall_date = current_date where id = offer.id;
    update public.equipment set recalled = true where id = unit.id;
  else
    if offer.status not in ('received','recall requested') then raise exception 'No collection is due.'; end if;
    if medanet_private.busy(unit.id) or medanet_private.has_issue(unit.id) then
      raise exception 'Complete existing commitments and resolve issues first.';
    end if;
    update public.equipment_offers set status = 'collected', collection_date = current_date,
      collection_notes = medanet_private.required(v,'notes','how collection was agreed and completed') where id = offer.id;
    update public.equipment set status = 'archived' where id = unit.id;
  end if;
end;
$$;

-- Dispatch only known actions. Each lookup scopes the target before taking
-- a lock. The unit lock serializes all related decisions, including changes
-- to the same loan, issue or offer. Payload fields never assign a role or ID.
create function medanet_private.lending_action(p_action text, p_id text, p_values jsonb)
returns void language plpgsql security definer set search_path = ''
set timezone = 'Europe/Sarajevo' as $$
declare
  actor uuid := auth.uid();
  org text;
  unit public.equipment;
  operation text;
begin
  select partner_id into org from public.profiles where id = actor for share;
  if not found or jsonb_typeof(p_values) is distinct from 'object' then
    raise exception 'Access denied.' using errcode = '42501';
  end if;
  if p_action = 'add' and org is not null then
    perform medanet_private.inventory_action(org,unit,p_action,p_values);
    return;
  elsif p_action in ('edit','inspect','clean','publish','hold','archive unit') then
    operation := 'inventory';
    select * into unit from public.equipment where id = p_id and partner_id = org for update;
  elsif p_action = 'request' then
    operation := 'request';
    select * into unit from public.equipment where id = p_id and
      (catalog_group = 'curated' or (catalog_group = 'managed' and id like 'U-%' and status in ('available','hold')))
      for update;
  elsif p_action in ('cancel','approve','decline') then
    operation := 'request';
    select e.* into unit from public.equipment e join public.borrowing_requests r on r.equipment_id = e.id
      where r.id = p_id and case when p_action = 'cancel' then r.user_id = actor else e.partner_id = org end
      for update of e;
  elsif p_action in ('extend','pickup','return','approve extension','decline extension','archive loan','report','staff report') then
    operation := case when p_action in ('report','staff report') then 'issue' else 'loan' end;
    select e.* into unit from public.equipment e join public.loans l on l.equipment_id = e.id
      join public.borrowing_requests r on r.id = l.request_id
      where l.id = p_id and case when p_action in ('extend','report') then r.user_id = actor else e.partner_id = org end
      for update of e;
  elsif p_action in ('resolve','review') then
    operation := 'issue';
    select e.* into unit from public.equipment e join public.loans l on l.equipment_id = e.id
      join public.issues i on i.loan_id = l.id where i.id = p_id and e.partner_id = org for update of e;
  elsif p_action in ('recall','collect') then
    operation := 'collection';
    select e.* into unit from public.equipment e join public.equipment_offers o on o.id = e.offer_id
      where o.id = p_id and e.source = 'temporary'
      and case when p_action = 'recall' then o.user_id = actor else e.partner_id = org end for update of e;
  end if;
  if unit.id is null then raise exception 'Access denied or record unavailable.' using errcode = '42501'; end if;

  case operation
    when 'inventory' then perform medanet_private.inventory_action(org,unit,p_action,p_values);
    when 'request' then perform medanet_private.request_action(unit,p_action,p_id,p_values);
    when 'loan' then perform medanet_private.loan_action(unit,p_action,p_id,p_values);
    when 'issue' then perform medanet_private.issue_action(unit,p_action,p_id,p_values);
    when 'collection' then perform medanet_private.collection_action(unit,p_action,p_values);
  end case;
exception when exclusion_violation then
  raise exception 'These dates conflict with an existing loan. Choose other dates or another item.';
end;
$$;

create function public.lending_action(p_action text, p_id text, p_values jsonb)
returns void language sql security invoker set search_path = '' as $$
  select medanet_private.lending_action(p_action,p_id,p_values);
$$;

-- Revoke defaults before commit. Only the authenticated entry point and
-- its private implementation can be called by a signed-in client.
revoke all on function
  medanet_private.required(jsonb,text,text), medanet_private.form_day(text),
  medanet_private.has_issue(text), medanet_private.busy(text), medanet_private.hold_unit(text,text),
  medanet_private.check_booking(public.equipment,date,date,text),
  medanet_private.inventory_action(text,public.equipment,text,jsonb),
  medanet_private.request_action(public.equipment,text,text,jsonb),
  medanet_private.loan_action(public.equipment,text,text,jsonb),
  medanet_private.issue_action(public.equipment,text,text,jsonb),
  medanet_private.collection_action(public.equipment,text,jsonb),
  medanet_private.lending_action(text,text,jsonb), public.lending_action(text,text,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function medanet_private.lending_action(text,text,jsonb), public.lending_action(text,text,jsonb)
  to authenticated;
commit;
