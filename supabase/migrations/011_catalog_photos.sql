-- Apply once after 010 as the existing owner. No backfill or default consent.
begin;

-- One random permission token per contribution. Withdrawal invalidates the
-- whole path, so a stale approval cannot publish after consent changes.
alter table public.equipment_offers
  add column photo_consent uuid unique,
  add column catalog_photo text unique,
  add constraint approved_copy_path check (catalog_photo is null or
    (photo_path is not null and photo_consent is not null
     and catalog_photo like 'catalog/' || photo_consent::text || '/%'));

-- This boolean is also checked on every public Storage download. Keep the
-- original uploader's UUID and private filename out of the public response.
create function medanet_private.visible_photo(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.equipment_offers o join public.equipment e on e.offer_id = o.id
    where o.catalog_photo = object_name and o.photo_consent is not null
      and o.status in ('received','recall requested')
      and e.catalog_group = 'managed' and e.id like 'U-%'
      and e.status in ('available','hold')
  );
$$;
revoke all on function medanet_private.visible_photo(text) from public, anon, authenticated, service_role;
grant execute on function medanet_private.visible_photo(text) to anon, authenticated;

-- Keep 009's immutable originals. Only receiving staff can upload a JPEG
-- preview to the separate catalog prefix after the owner has consented.
alter policy offer_upload_scope on storage.objects with check (
  bucket_id <> 'offer-photos' or (
    (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]+/[0-9a-f-]{36}\.(jpg|png|webp)$'
  ) or (
    name ~ '^catalog/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    and exists (select 1 from public.equipment_offers o join public.profiles p on p.partner_id = o.partner_id
      where p.id = (select auth.uid()) and o.photo_consent::text = split_part(storage.objects.name,'/',2)
        and o.status in ('received','recall requested') and o.catalog_photo is null)
  )
);

-- The original restrictive anon policy still applies alongside the grant.
-- Permit GET only for approved copies, never object listing or URL signing.
alter policy offer_private on storage.objects using (
  bucket_id <> 'offer-photos' or (storage.allow_only_operation('storage.object.get_authenticated')
    and medanet_private.visible_photo(name))
);
create policy catalog_photo_download on storage.objects for select to anon
  using (bucket_id = 'offer-photos' and name like 'catalog/%');
alter policy offer_download_scope on storage.objects using (
  bucket_id <> 'offer-photos'
  or exists (select 1 from public.equipment_offers o where o.photo_path = storage.objects.name)
  or (storage.allow_only_operation('storage.object.get_authenticated') and medanet_private.visible_photo(name))
);

-- Same lock order as recalls and collection. Consent never publishes on its
-- own. Approval never changes inventory status or the lending window.
create function medanet_private.offer_photo_action(p_id text, p_action text, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  org text;
  unit public.equipment;
  item public.equipment_offers;
begin
  select partner_id into org from public.profiles where id = actor for share;
  if not found then raise exception 'Access denied.' using errcode = '42501'; end if;
  select e.* into unit from public.equipment e join public.equipment_offers o on o.id = e.offer_id
    where o.id = p_id and o.photo_path is not null and e.catalog_group = 'managed'
      and case when p_action = 'approve' then e.partner_id = org else o.user_id = actor end
    for update of e;
  if not found then raise exception 'Access denied or photo unavailable.' using errcode = '42501'; end if;
  select * into strict item from public.equipment_offers where id = p_id for update;
  if p_action = 'withdraw' then
    update public.equipment_offers set photo_consent = null, catalog_photo = null where id = p_id;
    return;
  end if;
  if item.status not in ('received','recall requested') or unit.status = 'archived' then
    raise exception 'This equipment is no longer eligible for a catalogue photo.';
  end if;
  if p_action = 'allow' and item.photo_consent is null then
    update public.equipment_offers set photo_consent = gen_random_uuid() where id = p_id;
  elsif p_action = 'approve' and item.photo_consent is not null and item.catalog_photo is null then
    if not exists (
      select 1 from storage.objects s where s.bucket_id = 'offer-photos' and s.owner_id = actor::text
        and s.name = p_path and split_part(s.name,'/',2) = item.photo_consent::text
        and s.name ~ '^catalog/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
        and s.metadata->>'mimetype' = 'image/jpeg'
        and (s.metadata->>'size')::bigint between 1 and 204800
    ) then raise exception 'Could not verify the catalogue photo.'; end if;
    update public.equipment_offers set catalog_photo = p_path where id = p_id;
  else
    raise exception 'Photo permission has changed. Refresh and try again.';
  end if;
end;
$$;

create function public.offer_photo_action(p_id text, p_action text, p_path text)
returns void language sql security invoker set search_path = '' as $$
  select medanet_private.offer_photo_action(p_id,p_action,p_path);
$$;
revoke all on function medanet_private.offer_photo_action(text,text,text), public.offer_photo_action(text,text,text)
  from public, anon, authenticated, service_role;
grant execute on function medanet_private.offer_photo_action(text,text,text), public.offer_photo_action(text,text,text)
  to authenticated;

-- Preserve existing RPC signatures, privileges, stock and bundled photos.
create or replace function medanet_private.catalog_images(p_equipment_id text, p_partner_id text)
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
      then medanet_private.checked_photo(e.photo_path)
      when medanet_private.visible_photo(o.catalog_photo) then o.catalog_photo end
  from medanet_private.catalog_rows(p_equipment_id, p_partner_id, null, null) c
  join public.equipment e on e.id = c.id
  left join public.equipment_offers o on o.id = e.offer_id order by c.position_no;
$$;

-- Return consent and approval state with the existing scoped activity snapshot.
create or replace function medanet_private.lending_records(p_staff boolean)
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
    -- Pending, reviewed and withdrawn offers have no inventory unit yet.
    'offers', coalesce((select jsonb_agg(jsonb_build_object(
      'id', o.id, 'equipmentId', e.id, 'userId', o.user_id, 'partnerId', o.partner_id,
      'type', o.type, 'status', o.status, 'name', o.name, 'category', o.category, 'condition', o.condition,
      'model', o.model, 'size', o.size, 'accessories', o.accessories, 'faults', o.faults,
      'photoEligible', e.status <> 'archived' and e.catalog_group = 'managed',
      'photoConsent', o.photo_consent, 'photoApproved', o.catalog_photo is not null,
      'missingParts', o.missing_parts, 'photo', coalesce(o.photo_path, ''), 'created', o.created_at::date,
      'contact', jsonb_build_object('name', o.contact_name, 'phone', o.contact_phone, 'email', o.contact_email),
      'availableFrom', o.available_from, 'latestReturn', o.latest_return, 'ownerDeadline', o.owner_deadline,
      'reason', o.reason, 'decided', o.decided_at::date, 'terms', o.terms,
      'collectionPlan', o.collection_plan, 'instructions', o.instructions, 'handoverDate', o.handover_date,
      'recallDate', o.recall_date, 'collectionDate', o.collection_date, 'collectionNotes', o.collection_notes
    ) order by o.created_at desc, o.id)
      from public.equipment_offers o left join public.equipment e on e.offer_id = o.id
      where case when p_staff then o.partner_id = org else o.user_id = actor end), '[]')
  ) into result;
  return jsonb_strip_nulls(result);
end;
$$;

commit;
