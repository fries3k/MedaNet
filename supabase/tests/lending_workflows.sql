-- Disposable seeded test database ONLY. Execute the entire file together.
-- Uses the existing demo accounts by relationship, never by email. This suite
-- exercises real writes under the authenticated role, then rolls them back.
begin;
set local time zone 'Europe/Sarajevo';
set local lock_timeout = '3s';

do $fixtures$
declare
  a uuid := (select user_id from public.borrowing_requests where id = 'R-01');
  b uuid := (select user_id from public.borrowing_requests where id = 'R-02');
  staff uuid := (select id from public.profiles where partner_id = 'sarajevo-mobility-hub' limit 1);
  other uuid := (select id from public.profiles where partner_id = 'mostar-community-care' limit 1);
begin
  if (select count(distinct id) from unnest(array[a,b,staff,other]) ids(id)) <> 4
     or not public.equipment_available('wheelchair-1',current_date,current_date+7) then
    raise exception 'Use a fresh copy of the Phase 3 demo with wheelchair-1 available.';
  end if;
  perform set_config('demo.member_a',a::text,true);
  perform set_config('demo.member_b',b::text,true);
  perform set_config('demo.staff',staff::text,true);
  perform set_config('demo.other',other::text,true);
end;
$fixtures$;

set local role authenticated;
do $test$
declare
  a text := current_setting('demo.member_a');
  b text := current_setting('demo.member_b');
  staff text := current_setting('demo.staff');
  other text := current_setting('demo.other');
  unit text := 'wheelchair-1';
  form jsonb := jsonb_build_object('pickupDate',current_date,'returnDate',current_date+7,
    'terms',true,'contact',jsonb_build_object('name','Test','phone','000000','email','demo@example.test'));
  details jsonb := '{"condition":"Good","accessories":"None","differences":"None"}';
  req text;
  second_req text;
  loan_ref text;
  ext uuid;
  issue_ref text;
  stock text;
  name_tag text := 'Test ' || gen_random_uuid()::text;
  snapshot jsonb;
begin
  perform set_config('request.jwt.claim.sub',a,true);
  if auth.uid()::text is distinct from a then raise exception 'Test identity unavailable'; end if;
  begin
    perform public.lending_records(true);
    raise exception 'Member gained dashboard access';
  exception when insufficient_privilege then null; end;
  begin
    perform public.lending_action('request','WC-01',form);
    raise exception 'Legacy request accepted';
  exception when insufficient_privilege then null; end;
  perform public.lending_action('request',unit,form);
  select id into strict req from public.borrowing_requests where equipment_id = unit and status = 'pending';
  if not public.equipment_available(unit,current_date,current_date+7) then raise exception 'Pending request blocked dates'; end if;
  begin
    perform public.lending_action('request',unit,form);
    raise exception 'Duplicate accepted' using errcode = 'P0004';
  exception when raise_exception then
    if sqlerrm <> 'Request already pending or reserved.' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub',b,true);
  if exists (select 1 from public.borrowing_requests where id = req)
     or public.lending_records(false)->'requests' @> jsonb_build_array(jsonb_build_object('id',req)) then
    raise exception 'Another borrower saw a private request';
  end if;
  begin
    perform public.lending_action('cancel',req,'{}');
    raise exception 'Another borrower canceled the request';
  exception when insufficient_privilege then null; end;
  perform public.lending_action('request',unit,form);
  select id into strict second_req from public.borrowing_requests where equipment_id = unit and status = 'pending';
  perform set_config('request.jwt.claim.sub',other,true);
  begin
    perform public.lending_action('approve',req,'{}');
    raise exception 'Wrong partner approved';
  exception when insufficient_privilege then null; end;
  begin
    perform public.lending_action('hold',unit,'{"reason":"Test"}');
    raise exception 'Wrong partner modified stock';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',staff,true);
  perform public.lending_action('request',unit,form);
  select id into strict stock from public.borrowing_requests where equipment_id = unit and user_id = auth.uid();
  begin
    perform public.lending_action('approve',stock,'{}');
    raise exception 'Self-approval succeeded';
  exception when insufficient_privilege then null; end;
  perform public.lending_action('cancel',stock,'{}');
  perform public.lending_action('approve',req,'{}');
  select id into strict loan_ref from public.loans where request_id = req;
  begin
    perform public.lending_action('archive unit',unit,'{}');
    raise exception 'Reserved unit archived' using errcode = 'P0004';
  exception when raise_exception then
    if sqlerrm not like 'Resolve open issues%' then raise; end if;
  end;
  if public.equipment_available(unit,current_date+7,current_date+8) then raise exception 'Return day overlap allowed'; end if;
  begin
    perform public.lending_action('approve',second_req,'{}');
    raise exception 'Overlapping reservation approved' using errcode = 'P0004';
  exception when raise_exception then
    if sqlerrm not like 'These dates conflict%' then raise; end if;
  end;
  if not exists (select 1 from public.borrowing_requests where id = second_req and status = 'pending') then
    raise exception 'Failed approval changed the request';
  end if;
  perform public.lending_action('decline',second_req,'{"reason":"Already reserved"}');
  perform public.lending_action('pickup',loan_ref,details);
  perform set_config('request.jwt.claim.sub',other,true);
  begin
    perform public.lending_action('return',loan_ref,details);
    raise exception 'Wrong partner returned a loan';
  exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claim.sub',a,true);
  perform public.lending_action('extend',loan_ref,jsonb_build_object('date',current_date+9,'reason','Test'));
  select id into strict ext from public.loan_extensions where loan_id = loan_ref and status = 'pending';
  perform set_config('request.jwt.claim.sub',staff,true);
  perform public.lending_action('approve extension',loan_ref,jsonb_build_object('extensionId',ext,'decision','Agreed'));
  if public.equipment_available(unit,current_date+9,current_date+10) then raise exception 'Extension not reserved'; end if;
  perform set_config('request.jwt.claim.sub',a,true);
  perform public.lending_action('extend',loan_ref,jsonb_build_object('date',current_date+11,'reason','Test'));
  select id into strict ext from public.loan_extensions where loan_id = loan_ref and status = 'pending';
  perform set_config('request.jwt.claim.sub',staff,true);
  perform public.lending_action('decline extension',loan_ref,jsonb_build_object('extensionId',ext,'decision','Declined'));
  if not public.equipment_available(unit,current_date+10,current_date+11) then raise exception 'Decline changed dates'; end if;
  perform set_config('request.jwt.claim.sub',a,true);
  perform public.lending_action('extend',loan_ref,jsonb_build_object('date',current_date+12,'reason','Test'));
  perform public.lending_action('report',loan_ref,'{"type":"Damage","notes":"Test issue"}');
  select id into strict issue_ref from public.issues where loan_id = loan_ref;
  snapshot := public.lending_records(false);
  if snapshot->'equipment' <> '[]'::jsonb or exists (
    select 1 from jsonb_array_elements(snapshot->'issues') i where i ? 'reporterName' or i ? 'userId'
  ) then raise exception 'Private details leaked'; end if;
  begin
    perform public.lending_action('resolve',issue_ref,'{"notes":"Test"}');
    raise exception 'Borrower resolved own issue';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',staff,true);
  perform public.lending_action('return',loan_ref,details);
  if not exists (select 1 from public.loan_extensions where loan_id = loan_ref and status = 'closed on return')
     or public.equipment_available(unit,current_date,current_date) then raise exception 'Return missing hold or closed extension'; end if;
  begin
    perform public.lending_action('inspect',unit,'{"notes":"Test"}');
    raise exception 'Unresolved issue ignored' using errcode = 'P0004';
  exception when raise_exception then
    if sqlerrm <> 'This unit cannot be prepared now.' then raise; end if;
  end;
  perform public.lending_action('review',issue_ref,'{"notes":"Review"}');
  perform public.lending_action('resolve',issue_ref,'{"notes":"Resolved"}');
  perform public.lending_action('archive loan',loan_ref,'{}');
  perform public.lending_action('inspect',unit,'{"notes":"Checked"}');
  perform public.lending_action('clean',unit,'{}');
  perform public.lending_action('publish',unit,'{}');
  if not public.equipment_available(unit,current_date,current_date) then raise exception 'Publication failed'; end if;

  -- 008: archive the curated unit with its completed history still attached.
  perform public.lending_action('archive unit',unit,'{}');
  if not (public.lending_records(true)->'equipment' @> jsonb_build_array(jsonb_build_object('id',unit,'status','archived')))
     or exists (select 1 from public.public_equipment_catalog() c where c.id = unit)
     or exists (select 1 from public.catalog_with_images(null,'sarajevo-mobility-hub') c where c.id = unit)
     or exists (select 1 from public.catalog_with_images(unit,null))
     or public.equipment_available(unit,current_date,current_date) then raise exception 'Archive visibility failed'; end if;
  perform set_config('request.jwt.claim.sub',other,true);
  begin
    perform public.lending_action('restore unit',unit,'{}');
    raise exception 'Wrong organization restored equipment';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',a,true);
  begin
    perform public.lending_action('restore unit',unit,'{}');
    raise exception 'Borrower restored equipment';
  exception when insufficient_privilege then null; end;
  snapshot := public.lending_records(false);
  if not (snapshot->'requests' @> jsonb_build_array(jsonb_build_object('id',req))
      and snapshot->'loans' @> jsonb_build_array(jsonb_build_object('id',loan_ref))
      and snapshot->'issues' @> jsonb_build_array(jsonb_build_object('id',issue_ref))) then
    raise exception 'Archive lost borrower history';
  end if;
  perform set_config('request.jwt.claim.sub',staff,true);
  perform public.lending_action('restore unit',unit,'{}');
  if not exists (select 1 from public.equipment where id = unit and status = 'inspection' and not inspected and not cleaned)
    or exists (select 1 from public.catalog_with_images(unit,null)) then raise exception 'Restored without preparation'; end if;
  perform public.lending_action('inspect',unit,'{"notes":"Restored"}');
  perform public.lending_action('clean',unit,'{}');
  if exists (select 1 from public.catalog_with_images(unit,null)) then raise exception 'Visible before publish'; end if;
  perform public.lending_action('publish',unit,'{}');
  if not public.equipment_available(unit,current_date,current_date) then raise exception 'Republication failed'; end if;

  perform public.lending_action('add',null,jsonb_build_object('name',name_tag,'category','Walkers','condition','Good'));
  select id into strict stock from public.equipment where name = name_tag;
  if exists (select 1 from public.catalog_with_images(stock,null)) then raise exception 'Uninspected stock visible'; end if;
  perform public.lending_action('edit',stock,jsonb_build_object('name',name_tag,'category','Walkers','condition','Fair'));
  perform public.lending_action('inspect',stock,'{"notes":"Internal"}');
  perform public.lending_action('clean',stock,'{}');
  perform public.lending_action('publish',stock,'{}');
  if not public.equipment_available(stock,current_date,current_date) then raise exception 'Stock unavailable'; end if;
  perform public.lending_action('hold',stock,'{"reason":"Repair"}');
  if public.equipment_available(stock,current_date,current_date) then raise exception 'Hold ignored'; end if;
  perform public.lending_action('archive unit',stock,'{}');
  if exists (select 1 from public.catalog_with_images(stock,null)) then raise exception 'Archived stock visible'; end if;
  perform public.lending_action('restore unit',stock,'{}');
  perform public.lending_action('hold',stock,'{"reason":"Repair during preparation"}');
  if exists (select 1 from public.catalog_with_images(stock,null)) then raise exception 'Hold published restored stock'; end if;

  -- The seeded owner of O-03 is member B. Only that owner can recall it.
  perform set_config('request.jwt.claim.sub',a,true);
  begin
    perform public.lending_action('recall','O-03','{}');
    raise exception 'Another member recalled equipment';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',b,true);
  perform public.lending_action('recall','O-03','{}');
  if not exists (select 1 from public.equipment_offers where id = 'O-03' and status = 'recall requested')
    then raise exception 'Recall did not reach linked offer'; end if;
end;
$test$;
select 'PASS — lending workflows and authorization' as result;
rollback;
