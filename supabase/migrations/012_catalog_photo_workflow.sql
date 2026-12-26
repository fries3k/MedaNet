-- After 011. Existing originals, permissions and approved copies stay in place.
begin;
alter table public.equipment add column catalog_override text unique
  check (catalog_override ~ '^catalog/partner/[0-9a-f-]{36}\.jpg$');

-- Let the dashboard rebuild a missing 011 JPEG from its private original.
-- Keep the contributor's permission and every existing Storage object.
update public.equipment_offers o set catalog_photo = null
where o.photo_consent is not null and o.catalog_photo is not null
  and not exists (select 1 from storage.objects s
    where s.bucket_id = 'offer-photos' and s.name = o.catalog_photo);

-- The private bucket accepts an immutable original and a separate random
-- JPEG. Upload alone never makes either object publicly readable.
alter policy offer_upload_scope on storage.objects with check (
  bucket_id <> 'offer-photos' or (
    auth.uid() is not null and (
      ((storage.foldername(name))[1] = auth.uid()::text and name ~ '^[0-9a-f-]+/[0-9a-f-]{36}\.(jpg|png|webp)$')
      or name ~ '^catalog/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
      or (name ~ '^catalog/partner/[0-9a-f-]{36}\.jpg$'
          and exists (select 1 from public.profiles where id = auth.uid() and partner_id is not null))
    )
  )
);

create function medanet_private.check_catalog_upload(object_name text)
returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from storage.objects s join storage.buckets b on b.id = s.bucket_id
    where b.id = 'offer-photos' and b.public is false and s.name = object_name
      and s.owner_id = auth.uid()::text and s.metadata->>'mimetype' = 'image/jpeg'
      and (s.metadata->>'size')::bigint between 1 and 204800) then
    raise exception 'Could not verify the uploaded catalogue photo.';
  end if;
end;
$$;
revoke all on function medanet_private.check_catalog_upload(text) from public, anon, authenticated, service_role;

-- A replacement supersedes the previous path for both the RPC and Storage.
-- Original files in the contributor's folder can never satisfy this predicate.
create or replace function medanet_private.visible_photo(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select object_name like 'catalog/%' and exists (
    select 1 from public.equipment e left join public.equipment_offers o on e.offer_id = o.id
    where e.status in ('available','hold')
      and (e.catalog_group = 'curated' or (e.catalog_group = 'managed' and e.id like 'U-%'))
      and (e.offer_id is null or o.status in ('received','recall requested'))
      and (e.catalog_override = object_name or
        (e.catalog_override is null and o.photo_consent is not null and o.catalog_photo = object_name))
  );
$$;

-- Permit only direct object reads for visible copies. No listing or signing.
alter policy offer_private on storage.objects using (
  bucket_id <> 'offer-photos' or (medanet_private.visible_photo(name)
    and storage.allow_any_operation(array['storage.object.get_authenticated','object.get_authenticated','object.get']))
);
alter policy offer_download_scope on storage.objects using (
  bucket_id <> 'offer-photos'
  or exists (select 1 from public.equipment_offers o where o.photo_path = storage.objects.name)
  or (medanet_private.visible_photo(name)
    and storage.allow_any_operation(array['storage.object.get_authenticated','object.get_authenticated','object.get']))
);

-- Keep 010 validation and handover logic. Save consent and both paths atomically.
create or replace function medanet_private.offer_action(p_action text, p_id text, v jsonb)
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
  copy_path text := v->>'catalogPhoto';
  consent_id uuid;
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

    -- Only an explicit opt-in can link a sanitized copy to this offer.
    if v->'sharePhoto' = 'true'::jsonb then
      if photo is null or copy_path is null or copy_path !~ '^catalog/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' then
        raise exception 'A photo and a catalogue copy are required for public display.';
      end if;
      perform medanet_private.check_catalog_upload(copy_path);
      consent_id := split_part(copy_path,'/',2)::uuid;
    else
      copy_path := null;
    end if;

    insert into public.equipment_offers(photo_consent,catalog_photo,user_id,partner_id,type,name,category,condition,model,size,
      accessories,faults,missing_parts,photo_path,contact_name,contact_email,contact_phone,
      available_from,owner_deadline,collection_plan)
    values (consent_id,copy_path,actor,target,kind,medanet_private.required(v,'name','an item name'),v->>'category',v->>'condition',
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

-- Existing 007 action, still called under the managing partner's unit lock.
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

create or replace function medanet_private.offer_photo_action(p_id text, p_action text, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  org text;
  unit public.equipment;
  item public.equipment_offers;
begin
  select partner_id into org from public.profiles where id = actor for share;
  if not found then raise exception 'Access denied.' using errcode = '42501'; end if;
  -- Withdrawal also applies before receipt. This changes no loan or unit.
  if p_action = 'withdraw' then
    update public.equipment_offers set photo_consent = null, catalog_photo = null
      where id = p_id and user_id = actor and photo_consent is not null;
    if not found then raise exception 'Photo permission unavailable.' using errcode = '42501'; end if;
    return;
  end if;
  select e.* into unit from public.equipment e join public.equipment_offers o on o.id = e.offer_id
    where o.id = p_id and o.photo_path is not null and e.catalog_group = 'managed'
      and case when p_action = 'approve' then e.partner_id = org else o.user_id = actor end
    for update of e;
  if not found then raise exception 'Access denied or photo unavailable.' using errcode = '42501'; end if;
  select * into strict item from public.equipment_offers where id = p_id for update;
  if item.status not in ('received','recall requested') or unit.status = 'archived' then
    raise exception 'This equipment is no longer eligible for a catalogue photo.';
  end if;
  -- Compatibility for 011 consent granted before a copy was prepared.
  if p_action = 'approve' and item.photo_consent is not null and item.catalog_photo is null then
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
    case when medanet_private.visible_photo(e.catalog_override) then e.catalog_override
      when e.catalog_group = 'managed' and e.source = 'stock' and e.photo_path like 'data:image/%'
      then medanet_private.checked_photo(e.photo_path)
      when medanet_private.visible_photo(o.catalog_photo) then o.catalog_photo end
  from medanet_private.catalog_rows(p_equipment_id, p_partner_id, null, null) c
  join public.equipment e on e.id = c.id
  left join public.equipment_offers o on o.id = e.offer_id order by c.position_no;
$$;

commit;
