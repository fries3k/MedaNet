-- Apply after 009 as the table owner. Keep existing RLS and table grants.
begin;
create unique index one_offer_per_photo on public.equipment_offers(photo_path) where photo_path is not null;

-- Offers are part of the same consistent activity/dashboard snapshot.
-- Photo paths are private Storage keys. Public inventory never inherits one.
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

create function medanet_private.offer_action(p_action text, p_id text, v jsonb)
returns void language plpgsql security definer set search_path = ''
set timezone = 'Europe/Sarajevo' as $$
declare
  actor uuid := auth.uid();
  org text;
  item public.equipment_offers;
  target text := v->>'partnerId';
  kind text := v->>'type';
  photo text := nullif(v->>'photoPath','');
  starts date;
  deadline date;
  last_day date;
  plan text;
begin
  select partner_id into org from public.profiles where id = actor for share;
  if not found or jsonb_typeof(v) is distinct from 'object' then
    raise exception 'Access denied.' using errcode = '42501';
  end if;

  if p_action = 'submit' then
    if kind is null or kind not in ('temporary','donation') then
      raise exception 'Choose donation or temporary lending.';
    end if;
    if not exists (select 1 from public.partners p where p.id = target and v->>'category' = any(p.categories)) then
      raise exception 'Choose a partner and one of its accepted categories.';
    end if;
    if coalesce(v->>'condition','') not in ('Excellent','Very good','Good','Fair','Needs repair') then
      raise exception 'Choose the equipment condition.';
    end if;
    if kind = 'temporary' then
      starts := medanet_private.form_day(v->>'availableFrom');
      deadline := medanet_private.form_day(v->>'ownerDeadline');
      if starts < current_date or deadline <= starts then raise exception 'Choose a valid future lending window.'; end if;
      plan := medanet_private.required(v,'collectionPlan','a collection plan');
    end if;
    -- A client may only attach its own completed upload, once.
    -- The unique index covers simultaneous attempts to reuse the same key.
    if photo is not null then
      perform 1 from storage.objects s join storage.buckets b on b.id = s.bucket_id
      where s.bucket_id = 'offer-photos' and b.public is false and s.name = photo
        and s.owner_id = actor::text and split_part(photo,'/',1) = actor::text
        and photo ~ '^[0-9a-f-]+/[0-9a-f-]{36}\.(jpg|png|webp)$'
        and (s.metadata->>'size')::bigint between 1 and 204800
        and s.metadata->>'mimetype' in ('image/jpeg','image/png','image/webp');
      if not found or exists (select 1 from public.equipment_offers where photo_path = photo) then
        raise exception 'Choose your photo again before submitting.';
      end if;
    end if;

    insert into public.equipment_offers(user_id,partner_id,type,name,category,condition,model,size,
      accessories,faults,missing_parts,photo_path,contact_name,contact_email,contact_phone,
      available_from,owner_deadline,collection_plan)
    values (actor,target,kind,medanet_private.required(v,'name','an item name'),v->>'category',v->>'condition',
      coalesce(v->>'model',''),coalesce(v->>'size',''),coalesce(v->>'accessories',''),
      coalesce(v->>'faults',''),coalesce(v->>'missingParts',''),photo,
      medanet_private.required(v->'contact','name','a contact name'),
      medanet_private.required(v->'contact','email','a contact email'),
      medanet_private.required(v->'contact','phone','a contact phone number'),starts,deadline,plan);
    return;
  end if;

  -- The offer lock serializes review, withdrawal and receipt. Only the
  -- contributor can withdraw. Staff authority comes from the profile.
  select * into item from public.equipment_offers o where o.id = p_id
    and case when p_action = 'withdraw' then o.user_id = actor else o.partner_id = org end
    for update;
  if not found then raise exception 'Access denied or offer unavailable.' using errcode = '42501'; end if;

  if p_action = 'withdraw' then
    if item.status not in ('pending','accepted') then raise exception 'This offer can no longer be withdrawn.'; end if;
    update public.equipment_offers set status = 'withdrawn' where id = p_id;
  elsif p_action = 'handover' then
    if item.status <> 'accepted' or v->'terms' is distinct from 'true'::jsonb
       or exists (select 1 from public.equipment where offer_id = p_id) then
      raise exception 'Confirm handover and terms once.';
    end if;
    if item.type = 'temporary' then
      deadline := medanet_private.form_day(v->>'ownerDeadline');
      last_day := medanet_private.form_day(v->>'latestReturn');
      if deadline > item.owner_deadline or last_day >= deadline or last_day < current_date
          or last_day < item.available_from then
        raise exception 'Allow at least one day for inspection before the agreed owner deadline.';
      end if;
      plan := medanet_private.required(v,'collectionPlan','a collection plan');
    end if;
    -- The unique offer_id and composite foreign key in 001 protect the
    -- relationship. A failure rolls back both changes. Preparation starts
    -- with inspected and cleaned false, exactly like newly added stock.
    insert into public.equipment(partner_id,source,offer_id,name,category,condition,model,size,accessories,
      inquiry_only,available_from,latest_return,status)
    values (item.partner_id,item.type,item.id,item.name,item.category,item.condition,item.model,item.size,
      item.accessories,(item.name || ' ' || item.category) ~* 'hospital[ -]?beds?|patient[ -]?lifts?',
      coalesce(item.available_from,current_date),last_day,'inspection');
    update public.equipment_offers set status = 'received', terms = true, handover_date = current_date,
      owner_deadline = deadline, latest_return = last_day, collection_plan = plan where id = p_id;
  elsif item.status <> 'pending' then
    raise exception 'This offer has already been reviewed.';
  elsif p_action = 'accept' then
    update public.equipment_offers set status = 'accepted', decided_at = now(),
      instructions = medanet_private.required(v,'instructions','handover instructions') where id = p_id;
  elsif p_action in ('decline','refer') then
    update public.equipment_offers set status = case when p_action = 'decline' then 'declined' else 'referred' end,
      decided_at = now(), reason = medanet_private.required(v,'reason','a reason or specialist referral') where id = p_id;
  else
    raise exception 'Unknown offer action.';
  end if;
exception when unique_violation then
  if p_action = 'submit' then raise exception 'This offer is already pending.'; end if;
  raise exception 'This handover has already been recorded.';
end;
$$;

-- Recall and collection continue through lending_action from 007–008.
create function public.offer_action(p_action text, p_id text, p_values jsonb)
returns void language sql security invoker set search_path = '' as $$
  select medanet_private.offer_action(p_action,p_id,p_values);
$$;
revoke all on function medanet_private.offer_action(text,text,jsonb), public.offer_action(text,text,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function medanet_private.offer_action(text,text,jsonb), public.offer_action(text,text,jsonb)
  to authenticated;
commit;
