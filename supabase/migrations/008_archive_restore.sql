-- Run once after 007 as the same table owner. CREATE OR REPLACE keeps
-- the existing function signatures, grants and callers. No data is deleted.
begin;

-- Both catalogue RPCs, direct links and date checks use this projection.
-- Published units on hold stay listed. Archived and unpublished units do not.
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
    s.description, s.inquiry_only, s.status = 'available' and not s.inquiry_only, s.today, s.label,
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

-- Editing the condition or recording a repair during preparation must not
-- make an unpublished unit visible as a public hold.
create or replace function medanet_private.hold_unit(unit_id text, reason text)
returns void language sql set search_path = '' as $$
  update public.equipment
    set status = case when status = 'inspection' then 'inspection' else 'hold' end,
    hold_reason = reason,
    inspected = false, cleaned = false where id = unit_id;
$$;

-- Restore uses the same staff lookup and row lock as archive. All other
-- lending actions still use their existing authorization and validation.
create or replace function medanet_private.lending_action(p_action text, p_id text, p_values jsonb)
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
  elsif p_action in ('edit','inspect','clean','publish','hold','archive unit','restore unit') then
    operation := case when p_action = 'restore unit' then 'restore' else 'inventory' end;
    select * into unit from public.equipment where id = p_id and partner_id = org for update;
  elsif p_action = 'request' then
    operation := 'request';
    select * into unit from public.equipment where id = p_id and
      status in ('available','hold') and
      (catalog_group = 'curated' or (catalog_group = 'managed' and id like 'U-%'))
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
    when 'restore' then
      if unit.status <> 'archived' then raise exception 'Only archived units can be restored.'; end if;
      if unit.source = 'temporary' or unit.recalled or medanet_private.busy(unit.id)
          or medanet_private.has_issue(unit.id) then
        raise exception 'This unit cannot be restored while restricted or committed.';
      end if;
      -- Preserve the ID, catalogue position, inspection history and all related
      -- records. Both preparation steps must be repeated before publication.
      update public.equipment set status = 'inspection', inspected = false,
        cleaned = false, hold_reason = null where id = unit.id;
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

commit;
