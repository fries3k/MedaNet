-- Apply once after 016. Preserve existing signatures, callers and grants.
-- No changes to stored loans, applications, offer dates or photographs.
begin;

-- Pickup is permitted through the last reserved day, inclusive. A no-show
-- afterwards is history. A checked-out unit stays busy until actual return.
create or replace function medanet_private.busy(unit_id text)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.loans l where l.equipment_id = unit_id
      and (l.status = 'active' or (l.status = 'reserved'
        and l.return_date >= (now() at time zone 'Europe/Sarajevo')::date))
  );
$$;

-- Same inventory actions as 012, under the lending dispatcher's unit lock
-- and Sarajevo calendar. Only the preparation guard changes.
create or replace function medanet_private.inventory_action(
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
      -- No uploaded replacement means keep the previous image.
      if v->>'replacement' is not null then
        if v->>'replacement' !~ '^catalog/partner/[0-9a-f-]{36}\.jpg$' then
          raise exception 'Invalid replacement photo.';
        end if;
        perform medanet_private.check_catalog_upload(v->>'replacement');
        update public.equipment set catalog_override = v->>'replacement' where id = unit.id;
      end if;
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
    -- A recall stops new bookings. Preparation may still be needed between
    -- existing bookings. latest_return is set before the owner's deadline
    -- at handover. Never clear the recall flag when preparing or publishing.
    if unit.recalled and not exists (
      select 1 from public.loans l
      where l.equipment_id = unit.id and l.status = 'reserved'
        and l.pickup_date >= unit.available_from
        and l.return_date between current_date and unit.latest_return
    ) then
      raise exception 'No remaining reservation permits preparation after recall.';
    end if;
    if medanet_private.has_issue(unit.id) or unit.status = 'available'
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

-- Keep the 008 projection and ordering. Use the same readiness predicate
-- for accepts_requests and date checks so recalled stock cannot invite
-- new requests even when prepared for an existing reservation.
create or replace function medanet_private.catalog_rows(
  p_equipment_id text, p_partner_id text, p_pickup date, p_return date
)
returns table (
  id text, partner_id text, name text, category text, condition text,
  model text, size text, accessories text, description text,
  inquiry_only boolean, accepts_requests boolean, checked_on date,
  availability text, notice_date date, dates_available boolean, position_no bigint
)
language sql stable security definer
set search_path = ''
as $$
  with calendar as (
    select (now() at time zone 'Europe/Sarajevo')::date as today
  ),
  visible as (
    select e.id, e.partner_id, e.name, e.category, e.condition, e.model, e.size, e.accessories,
      case when e.catalog_group = 'curated' then coalesce(e.description, '')
           else coalesce(nullif(e.availability_notes, ''), 'Equipment offered through a MedaNet partner.')
      end as description,
      e.inquiry_only, e.status, e.recalled, e.available_from, e.latest_return,
      row_number() over (order by e.catalog_order nulls last, e.created_at desc, e.id) as position_no
    from public.equipment e
    where (p_equipment_id is null or e.id = p_equipment_id)
      and (p_partner_id is null or e.partner_id = p_partner_id)
      and e.status in ('available', 'hold')
      and (e.catalog_group = 'curated' or (e.catalog_group = 'managed' and e.id like 'U-%'))
  ),
  facts as (
    select v.*, c.today,
      v.status = 'available' and not v.inquiry_only and not v.recalled
        and not exists (
          select 1 from public.loans l join public.issues i on i.loan_id = l.id
          where l.equipment_id = v.id and i.status <> 'resolved'
        ) as ready,
      -- The UI shows only a due day or the next reservation day, never
      -- a loan, borrower, issue, inspection, hold reason or staff record.
      (select max(l.return_date) from public.loans l
       where l.equipment_id = v.id and l.status = 'active') as due,
      exists (
        select 1 from public.loans l where l.equipment_id = v.id
          and l.status = 'reserved' and c.today between l.pickup_date and l.return_date
      ) as reserved_today,
      (select min(l.pickup_date) from public.loans l where l.equipment_id = v.id
         and l.status = 'reserved' and l.pickup_date > c.today) as next_reservation
    from visible v cross join calendar c
  ),
  summary as (
    select f.*,
      case
        when f.due is not null then 'On loan'
        when f.reserved_today then 'Reserved'
        when f.inquiry_only then 'Contact partner'
        when f.status = 'hold' then 'On hold'
        when f.status <> 'available' then 'Unavailable'
        when not f.ready or f.today < f.available_from or f.today > f.latest_return then 'Unavailable today'
        else 'Available today'
      end as label
    from facts f
  )
  select s.id, s.partner_id, s.name, s.category, s.condition, s.model, s.size, s.accessories,
    s.description, s.inquiry_only, s.ready, s.today, s.label,
    case when s.label = 'On loan' then s.due
         when s.label = 'Available today' then s.next_reservation end,
    -- Both endpoints are occupied. Overdue equipment has no known free date.
    -- Pending requests and returned loans do not reserve equipment.
    s.ready and p_pickup is not null and p_return is not null
      and isfinite(p_pickup) and isfinite(p_return)
      and p_pickup >= s.today and p_return >= p_pickup
      and p_pickup >= s.available_from and (s.latest_return is null or p_return <= s.latest_return)
      and not exists (
        select 1 from public.loans l
        where l.equipment_id = s.id and l.status in ('reserved', 'active')
          and ((l.status = 'active' and l.return_date < s.today)
               or (p_pickup <= l.return_date and p_return >= l.pickup_date))
      ),
    s.position_no
  from summary s;
$$;

commit;
