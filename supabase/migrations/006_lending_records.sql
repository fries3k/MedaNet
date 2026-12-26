-- Phase 5, part 1. Run as the table owner after 005. Keep medanet_private
-- outside the Data API. No new table grants, policy changes or data copies.
begin;

-- Photos currently use the same 200 KB data URLs as the existing forms.
-- A path, arbitrary URL or issue attachment must never become a public image.
create function medanet_private.checked_photo(value text)
returns text language plpgsql immutable set search_path = '' as $$
begin
  if coalesce(value, '') = '' then return null; end if;
  if length(value) > 273100 or value !~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$'
     or length(split_part(value, ',', 2)) % 4 <> 0 then
    raise exception 'Use a JPG, PNG or WebP photo up to 200 KB.';
  end if;
  if octet_length(decode(split_part(value, ',', 2), 'base64')) > 204800 then
    raise exception 'Use a JPG, PNG or WebP photo up to 200 KB.';
  end if;
  return value;
end;
$$;
revoke all on function medanet_private.checked_photo(text) from public, anon, authenticated, service_role;

-- Only partner stock photos are public. Reuse 005 for visibility, dates and
-- ordering. The original RPC signature stays available to older clients.
create function medanet_private.catalog_images(p_equipment_id text, p_partner_id text)
returns table (
  id text, partner_id text, name text, category text, condition text,
  model text, size text, accessories text, description text, inquiry_only boolean,
  accepts_requests boolean, checked_on date, availability text, notice_date date, photo text
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.partner_id, c.name, c.category, c.condition, c.model, c.size,
    c.accessories, c.description, c.inquiry_only, c.accepts_requests, c.checked_on,
    c.availability, c.notice_date,
    case when e.catalog_group = 'managed' and e.source = 'stock' and e.photo_path like 'data:image/%'
      then medanet_private.checked_photo(e.photo_path) end
  from medanet_private.catalog_rows(p_equipment_id, p_partner_id, null, null) c
  join public.equipment e on e.id = c.id order by c.position_no;
$$;
create function public.catalog_with_images(p_equipment_id text, p_partner_id text)
returns table (
  id text, partner_id text, name text, category text, condition text,
  model text, size text, accessories text, description text, inquiry_only boolean,
  accepts_requests boolean, checked_on date, availability text, notice_date date, photo text
)
language sql stable security invoker set search_path = '' as $$
  select * from medanet_private.catalog_images(p_equipment_id, p_partner_id);
$$;
revoke all on function medanet_private.catalog_images(text,text), public.catalog_with_images(text,text)
  from public, anon, authenticated, service_role;
grant execute on function medanet_private.catalog_images(text,text), public.catalog_with_images(text,text)
  to anon, authenticated;

-- One consistent snapshot for one screen. Even staff see only their personal
-- records in My Activity. The dashboard derives its organization from Auth.
-- Explicit projections keep inventory notes, reporter IDs and staff profiles
-- out of the borrower response. Legacy IDs still work for history.
create function medanet_private.lending_records(p_staff boolean)
returns jsonb language plpgsql stable security definer set search_path = ''
set timezone = 'Europe/Sarajevo' as $$
declare
  actor uuid := auth.uid();
  org text;
  result jsonb;
begin
  select partner_id into org from public.profiles where id = actor;
  if not found or p_staff is null or (p_staff and org is null) then
    raise exception 'Access denied.' using errcode = '42501';
  end if;

  with requests as (
    select r.*, e.partner_id, e.name as unit_name, e.recalled, p.name as borrower_name
    from public.borrowing_requests r
    join public.equipment e on e.id = r.equipment_id
    join public.profiles p on p.id = r.user_id
    where case when p_staff then e.partner_id = org else r.user_id = actor end
  ), loans as (
    select l.*, r.partner_id, r.user_id
    from public.loans l join requests r on r.id = l.request_id
  )
  select jsonb_build_object(
    'today', current_date,
    'requests', coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'userId', r.user_id, 'partnerId', r.partner_id, 'equipmentId', r.equipment_id,
      'unitName', r.unit_name, 'recalled', r.recalled, 'memberName', r.borrower_name,
      'pickupDate', r.pickup_date, 'returnDate', r.return_date, 'terms', r.terms,
      'contact', jsonb_build_object('name', r.contact_name, 'phone', r.contact_phone, 'email', r.contact_email),
      'status', r.status, 'reason', r.reason, 'created', r.created_at::date, 'decided', r.decided_at::date
    ) order by r.created_at desc, r.id) from requests r), '[]'),
    'loans', coalesce((select jsonb_agg(jsonb_build_object(
      'id', l.id, 'requestId', l.request_id, 'equipmentId', l.equipment_id,
      'partnerId', l.partner_id, 'userId', l.user_id, 'status', l.status, 'archived', l.archived,
      'pickupDate', l.pickup_date, 'returnDate', l.return_date,
      'pickup', case when l.actual_pickup_date is not null then jsonb_build_object(
        'date', l.actual_pickup_date, 'condition', l.pickup_condition, 'accessories', l.pickup_accessories) end,
      'returned', case when l.actual_return_date is not null then jsonb_build_object(
        'date', l.actual_return_date, 'condition', l.return_condition,
        'accessories', l.return_accessories, 'differences', l.return_differences) end,
      'extensions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'date', x.requested_date, 'reason', x.reason, 'status', x.status,
        'decision', x.decision, 'created', x.created_at, 'decided', x.decided_at
      ) order by x.created_at, x.requested_date, x.id) from public.loan_extensions x where x.loan_id = l.id), '[]')
    ) order by l.created_at desc, l.id) from loans l), '[]'),
    'issues', coalesce((select jsonb_agg(jsonb_build_object(
      'id', i.id, 'loanId', i.loan_id, 'equipmentId', l.equipment_id, 'partnerId', l.partner_id,
      'reporterName', case when p_staff then p.name end, 'type', i.type, 'notes', i.notes,
      'photo', i.photo_path, 'status', i.status, 'reviewNotes', i.review_notes, 'outcome', i.outcome,
      'created', i.created_at::date, 'updated', i.updated_at::date
    ) order by i.created_at desc, i.id)
      from public.issues i join loans l on l.id = i.loan_id join public.profiles p on p.id = i.user_id), '[]'),
    'equipment', coalesce((select jsonb_agg(jsonb_build_object(
      'id', e.id, 'partnerId', e.partner_id, 'city', p.city, 'name', e.name, 'category', e.category,
      'model', e.model, 'size', e.size, 'condition', e.condition, 'accessories', e.accessories,
      'photo', coalesce(e.photo_path, ''), 'status', e.status, 'source', e.source, 'offerId', e.offer_id,
      'inspected', e.inspected, 'inspectionDate', e.inspection_date, 'inspectionNotes', e.inspection_notes,
      'cleaned', e.cleaned, 'cleanedDate', e.cleaned_date, 'holdReason', e.hold_reason, 'recalled', e.recalled,
      'inquiryOnly', e.inquiry_only, 'availableFrom', e.available_from, 'latestReturn', coalesce(e.latest_return::text, ''),
      'availabilityNotes', e.availability_notes, 'deliveryNotes', e.delivery_notes
    ) order by e.created_at desc, e.catalog_order, e.id)
      from public.equipment e join public.partners p on p.id = e.partner_id
      where p_staff and e.partner_id = org), '[]'),
    -- Only offers already linked to an inventory unit cross the Phase 5 boundary.
    'linkedOffers', coalesce((select jsonb_agg(jsonb_build_object(
      'id', o.id, 'equipmentId', e.id, 'userId', o.user_id, 'partnerId', o.partner_id,
      'type', o.type, 'status', o.status, 'name', o.name, 'category', o.category, 'condition', o.condition,
      'model', o.model, 'size', o.size, 'accessories', o.accessories, 'faults', o.faults,
      'missingParts', o.missing_parts, 'photo', coalesce(o.photo_path, ''), 'created', o.created_at::date,
      'contact', jsonb_build_object('name', o.contact_name, 'phone', o.contact_phone, 'email', o.contact_email),
      'availableFrom', o.available_from, 'latestReturn', o.latest_return, 'ownerDeadline', o.owner_deadline,
      'collectionPlan', o.collection_plan, 'instructions', o.instructions, 'handoverDate', o.handover_date,
      'recallDate', o.recall_date, 'collectionDate', o.collection_date, 'collectionNotes', o.collection_notes
    ) order by o.created_at desc, o.id)
      from public.equipment_offers o join public.equipment e on e.offer_id = o.id
      where case when p_staff then o.partner_id = org else o.user_id = actor end), '[]')
  ) into result;
  return jsonb_strip_nulls(result);
end;
$$;

create function public.lending_records(p_staff boolean)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select medanet_private.lending_records(p_staff);
$$;
revoke all on function medanet_private.lending_records(boolean), public.lending_records(boolean)
  from public, anon, authenticated, service_role;
grant execute on function medanet_private.lending_records(boolean), public.lending_records(boolean)
  to authenticated;
commit;
