-- DISPOSABLE Supabase project only. NEVER use the shared demo.
-- Use a fresh project with no integrations, webhooks, custom jobs or secrets.
-- Apply 001 through 012 in sequence, then 017. Omit 013-016 in this harness:
-- no photo download changes, Vault, HTTP sync, Community or reviews needed.
-- In Authentication > Users create exactly three disposable users (Add user,
-- Auto Confirm, no invitations). No seeds, no equipment, no organizations.
-- Run this WHOLE file once as postgres in SQL Editor. Do not run fragments.
-- Only fixture setup uses owner permissions. No Auth or Storage writes.
-- Five rows are emitted before ROLLBACK. A setup error means no test ran.
begin;
set local time zone 'Europe/Sarajevo';
set local lock_timeout = '2s';
set local statement_timeout = '20s';

do $guard$
begin
  if current_user <> 'postgres' or exists (select 1 from public.partners)
     or exists (select 1 from public.equipment)
     or exists (select 1 from public.partner_applications)
     or (select count(*) from public.profiles) <> 3
     or (select count(*) from auth.users) <> 3
     or to_regprocedure('medanet_private.sync_equipment_photos()') is not null
     or exists (select 1 from storage.buckets where id = 'equipment-photos') then
    raise exception 'STOP. Use only an empty disposable project as described at the top.';
  end if;
  if exists (select 1 from pg_trigger t join pg_class c on c.oid = t.tgrelid
             where c.relnamespace = 'public'::regnamespace and not t.tgisinternal)
     or exists (select 1 from pg_rules where schemaname = 'public' and rulename <> '_RETURN')
     then
    raise exception 'Unexpected triggers or rules. Stop and inspect the disposable setup.';
  end if;
end;
$guard$;

-- Transaction-local identities. Do not depend on names, emails or seed IDs.
do $fixtures$
declare
  ids uuid[] := (select array_agg(id order by id) from public.profiles);
begin
  perform set_config('trial.staff', ids[1]::text, true);
  perform set_config('trial.owner', ids[2]::text, true);
  perform set_config('trial.borrower', ids[3]::text, true);
  insert into public.partners(id,name,city,address,pickup,hours,phone,email,categories)
    values ('trial','Fictional test partner','Test city','Test street','Desk','Daytime',
            '000000','partner@example.test',array['Mobility']);
  update public.profiles set partner_id = 'trial' where id = ids[1];

  insert into public.equipment_offers
    (id,user_id,partner_id,type,name,category,condition,contact_name,contact_email,contact_phone,
     status,terms,available_from,owner_deadline,latest_return,collection_plan,handover_date)
  select tag,ids[2],'trial','temporary',tag,'Mobility','Good','Owner','owner@example.test',
         '000000','received',true,current_date-15,current_date+11,current_date+10,'Test desk',current_date-15
  from unnest(array['expired','prepare','blocked']) as offers(tag);

  insert into public.equipment
    (id,partner_id,name,category,condition,source,offer_id,status,inspected,cleaned,available_from,latest_return)
  select 'U-' || id,partner_id,name,category,condition,type,id,'available',true,true,available_from,latest_return
  from public.equipment_offers where partner_id = 'trial';

  insert into public.equipment
    (id,partner_id,name,category,condition,status,inspected,cleaned,available_from)
  select 'U-' || tag,'trial',tag,'Mobility','Good','available',true,true,current_date-15
  from unnest(array['missed','late','normal']) as units(tag);

  -- Build past states directly. No clock changes. The first prepare loan
  -- is overdue and the next approved booking allows pickup starting today.
  insert into public.borrowing_requests
    (id,user_id,equipment_id,pickup_date,return_date,contact_name,contact_email,contact_phone,terms,status)
  select ref,ids[3],unit,current_date+starts,current_date+ends,'Borrower',
         'borrower@example.test','000000',true,'approved'
  from (values ('missed','U-missed',-4,-1), ('expired','U-expired',-4,-1),
               ('late','U-late',-4,-1), ('first','U-prepare',-5,-1),
               ('next','U-prepare',0,10), ('active','U-blocked',0,1)) as bookings(ref,unit,starts,ends);

  insert into public.loans
    (id,request_id,equipment_id,pickup_date,return_date,status,actual_pickup_date,pickup_condition,pickup_accessories)
  select 'loan-' || r.id,r.id,r.equipment_id,r.pickup_date,r.return_date,
         case when picked then 'active' else 'reserved' end,
         case when picked then r.pickup_date end,case when picked then 'Good' end,case when picked then 'None' end
  from (select *, id in ('late','first','active') as picked
        from public.borrowing_requests where user_id = ids[3] and status = 'approved') r;
end;
$fixtures$;

-- Each case has a PL/pgSQL exception block. A failure unwinds that case
-- and records FAIL. Only exact expected rejection messages count as success.
set local role authenticated;
do $tests$
declare
  staff text := current_setting('trial.staff');
  owner_id text := current_setting('trial.owner');
  borrower text := current_setting('trial.borrower');
  details jsonb := '{"condition":"Good","accessories":"None","differences":"None"}';
  form jsonb := '{"terms":true,"contact":{"name":"Borrower","email":"borrower@example.test","phone":"000000"}}';
  dates jsonb := jsonb_build_object('pickupDate',current_date+5,'returnDate',current_date+7);
  extension jsonb := jsonb_build_object('date',current_date+3,'reason','Test extension');
  request_ref text;
  loan_ref text;
  ext uuid;
  result jsonb := '[]';
  test_name text;
  outcome text;
  detail text;
begin
  if current_user <> 'authenticated' then raise exception 'Test role unavailable'; end if;
  for n in 1..5 loop
    test_name := 'Identity check';
    outcome := 'PASS';
    detail := null;
    begin
      perform set_config('request.jwt.claim.sub',staff,true);
      if auth.uid()::text is distinct from staff then raise exception 'Test identity unavailable'; end if;
      case n
      when 1 then
        test_name := 'Missed pickup releases management and collection';
        perform public.lending_action('archive unit','U-missed','{}');
        perform public.lending_action('collect','expired','{"notes":"Returned to fixture owner"}');
        if (select count(*) from public.equipment where id in ('U-missed','U-expired') and status='archived') <> 2
          or not exists (select 1 from public.equipment_offers where id='expired' and status='collected')
          or (select count(*) from public.loans where id in ('loan-missed','loan-expired')
              and status='reserved' and actual_pickup_date is null and return_date < current_date) <> 2 then
          raise exception 'Management failed or history changed';
        end if;
        perform set_config('request.jwt.claim.sub',borrower,true);
        if not exists (select 1 from jsonb_array_elements(public.lending_records(false)->'loans') l
          where l->>'id'='loan-missed' and l->>'status'='reserved' and (l->>'returnDate')::date < current_date)
          then raise exception 'Missing borrower history'; end if;

      when 2 then
        test_name := 'Overdue active loan stays protected';
        if public.equipment_available('U-late',current_date+3,current_date+5) is distinct from false then
          raise exception 'Overdue item bookable';
        end if;
        begin
          perform public.lending_action('archive unit','U-late','{}');
          raise exception 'Archived overdue equipment' using errcode='P0004';
        exception when raise_exception then
          if sqlerrm <> 'Resolve open issues, finish commitments and return temporary items to the owner first.' then raise; end if;
        end;
        if not exists (select 1 from public.loans where id='loan-late' and status='active'
          and return_date < current_date and actual_return_date is null) then raise exception 'Active loan lost'; end if;

      when 3 then
        test_name := 'Recall preserves preparation and pickup of approved booking';
        perform set_config('request.jwt.claim.sub',owner_id,true);
        perform public.lending_action('recall','prepare','{}');
        perform set_config('request.jwt.claim.sub',staff,true);
        perform public.lending_action('return','loan-first',details);
        if not exists (select 1 from public.equipment where id='U-prepare' and recalled
          and status='hold' and not inspected and not cleaned) then raise exception 'Preparation hold missing'; end if;
        begin
          perform public.lending_action('collect','prepare','{"notes":"Too early"}');
          raise exception 'Collected despite valid reservation' using errcode='P0004';
        exception when raise_exception then
          if sqlerrm <> 'Complete existing commitments and resolve issues first.' then raise; end if;
        end;
        perform public.lending_action('inspect','U-prepare','{"notes":"Checked"}');
        perform public.lending_action('clean','U-prepare','{}');
        perform public.lending_action('publish','U-prepare','{}');
        if not exists (select 1 from public.equipment where id='U-prepare' and recalled
          and status='available' and inspected and cleaned and latest_return=current_date+10)
          then raise exception 'Preparation changed recall or deadline'; end if;
        perform public.lending_action('pickup','loan-next',details);
        if not exists (select 1 from public.loans where id='loan-next' and status='active'
          and actual_pickup_date=current_date and return_date=current_date+10)
          then raise exception 'Existing booking lost'; end if;

      when 4 then
        test_name := 'Recall blocks new requests, approvals and extensions';
        -- Prove these dates were free before recall. Leave both decisions pending.
        perform set_config('request.jwt.claim.sub',borrower,true);
        if public.equipment_available('U-blocked',current_date+5,current_date+7) is distinct from true
          then raise exception 'Invalid pre-recall availability'; end if;
        perform public.lending_action('request','U-blocked',form || dates);
        select id into strict request_ref from public.borrowing_requests
          where equipment_id='U-blocked' and status='pending';
        perform public.lending_action('extend','loan-active',extension);
        select id into strict ext from public.loan_extensions where loan_id='loan-active' and status='pending';
        perform set_config('request.jwt.claim.sub',owner_id,true);
        perform public.lending_action('recall','blocked','{}');
        perform set_config('request.jwt.claim.sub',staff,true);
        begin
          perform public.lending_action('approve',request_ref,'{}');
          raise exception 'Approved after recall' using errcode='P0004';
        exception when raise_exception then
          if sqlerrm <> 'This item is unavailable or on hold.' then raise; end if;
        end;
        begin
          perform public.lending_action('approve extension','loan-active',
            jsonb_build_object('extensionId',ext,'decision','Test approval'));
          raise exception 'Extended after recall' using errcode='P0004';
        exception when raise_exception then
          if sqlerrm <> 'This item is unavailable or on hold.' then raise; end if;
        end;
        -- Remove the pending extension as an alternative reason to reject the next one.
        perform public.lending_action('decline extension','loan-active',
          jsonb_build_object('extensionId',ext,'decision','Recalled'));
        perform set_config('request.jwt.claim.sub',borrower,true);
        if public.equipment_available('U-blocked',current_date+5,current_date+7) is distinct from false
          or not exists (select 1 from public.public_equipment_catalog('U-blocked',null) where not accepts_requests)
          then raise exception 'Recalled unit still bookable'; end if;
        begin
          perform public.lending_action('request','U-blocked',form ||
            jsonb_build_object('pickupDate',current_date+8,'returnDate',current_date+9));
          raise exception 'New request after recall' using errcode='P0004';
        exception when raise_exception then
          if sqlerrm <> 'Not available for the selected dates. Try another date range.' then raise; end if;
        end;
        begin
          perform public.lending_action('extend','loan-active',extension);
          raise exception 'New extension after recall' using errcode='P0004';
        exception when raise_exception then
          if sqlerrm <> 'An extension is unavailable.' then raise; end if;
        end;
        if not exists (select 1 from public.borrowing_requests where id=request_ref and status='pending')
          or not exists (select 1 from public.loans where id='loan-active' and status='active' and return_date=current_date+1)
          or exists (select 1 from public.loan_extensions where loan_id='loan-active' and status='pending')
          then raise exception 'Unexpected change to original commitments'; end if;

      when 5 then
        test_name := 'Normal request, approval, pickup, return and republication';
        perform set_config('request.jwt.claim.sub',borrower,true);
        perform public.lending_action('request','U-normal',form ||
          jsonb_build_object('pickupDate',current_date,'returnDate',current_date+2));
        select id into strict request_ref from public.borrowing_requests
          where equipment_id='U-normal' and status='pending';
        begin
          perform public.lending_action('approve',request_ref,'{}');
          raise exception 'Member approved own request' using errcode='P0004';
        exception when insufficient_privilege then null;
        end;
        perform set_config('request.jwt.claim.sub',staff,true);
        perform public.lending_action('approve',request_ref,'{}');
        select id into strict loan_ref from public.loans where request_id=request_ref and status='reserved';
        if public.equipment_available('U-normal',current_date,current_date+2) is distinct from false
          then raise exception 'Approved booking did not reserve dates'; end if;
        perform public.lending_action('pickup',loan_ref,details);
        perform public.lending_action('return',loan_ref,details);
        if not exists (select 1 from public.loans where id=loan_ref and status='returned'
          and actual_pickup_date=current_date and actual_return_date=current_date)
          or not exists (select 1 from public.equipment where id='U-normal' and status='hold')
          then raise exception 'Return or hold missing'; end if;
        perform public.lending_action('inspect','U-normal','{"notes":"Checked"}');
        perform public.lending_action('clean','U-normal','{}');
        perform public.lending_action('publish','U-normal','{}');
        if public.equipment_available('U-normal',current_date,current_date+2) is distinct from true
          then raise exception 'Normal stock not available after preparation'; end if;
      end case;
    exception when others then
      outcome := 'FAIL';
      detail := sqlstate || ' ' || sqlerrm;
    end;
    raise notice 'Test % %: % %', n, outcome, test_name, coalesce(detail,'');
    result := result || jsonb_build_array(jsonb_build_object(
      'test_no',n,'scenario',test_name,'result',outcome,'detail',detail));
  end loop;
  perform set_config('trial.results',result::text,true);
end;
$tests$;

select * from jsonb_to_recordset(current_setting('trial.results')::jsonb)
  as results(test_no integer, scenario text, result text, detail text)
order by test_no;
rollback;
