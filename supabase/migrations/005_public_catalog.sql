-- Phase 4. Run once after 004_security.sql as the owner of the MedaNet tables.
-- Keep medanet_private outside the Data API's exposed schemas. No table
-- permissions or RLS policies change, and these functions never write data.
begin;

-- One visibility rule for lists, direct links and date checks. Only this
-- private helper needs owner access to read bookings and unresolved issues.
-- The result contains public fields only, even for a direct SQL caller.
create function medanet_private.catalog_rows(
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
      and (
        e.catalog_group = 'curated'
        or (e.catalog_group = 'managed' and e.id like 'U-%' and e.status in ('available', 'hold'))
      )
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

-- The public wrappers run as the caller. No raw table access is required.
create function public.public_equipment_catalog(
  p_equipment_id text default null, p_partner_id text default null
)
returns table (
  id text, partner_id text, name text, category text, condition text,
  model text, size text, accessories text, description text,
  inquiry_only boolean, accepts_requests boolean, checked_on date,
  availability text, notice_date date
)
language sql stable security invoker
set search_path = ''
as $$
  select c.id, c.partner_id, c.name, c.category, c.condition, c.model, c.size,
    c.accessories, c.description, c.inquiry_only, c.accepts_requests,
    c.checked_on, c.availability, c.notice_date
  from medanet_private.catalog_rows(p_equipment_id, p_partner_id, null, null) c
  order by c.position_no;
$$;

-- A missing or non-public ID returns the same false result as an unavailable
-- unit. This check does not create a request or guarantee a reservation.
create function public.equipment_available(p_equipment_id text, p_pickup date, p_return date)
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select p_equipment_id is not null and exists (
    select 1 from medanet_private.catalog_rows(p_equipment_id, null, p_pickup, p_return) c
    where c.dates_available
  );
$$;

-- Schema USAGE allows the wrappers to resolve the helper. The unrelated
-- signup trigger remains non-executable by clients, as revoked in 003.
revoke all on function medanet_private.catalog_rows(text, text, date, date),
  public.public_equipment_catalog(text, text), public.equipment_available(text, date, date)
  from public, anon, authenticated, service_role;
grant usage on schema medanet_private to anon, authenticated;
grant execute on function medanet_private.catalog_rows(text, text, date, date),
  public.public_equipment_catalog(text, text), public.equipment_available(text, date, date)
  to anon, authenticated;

commit;
