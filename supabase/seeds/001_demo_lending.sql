-- Phase 3, step 1. Run the entire file in the Supabase SQL Editor as the owner.
-- Create SEVEN NEW accounts through MedaNet /register with the names and
-- phone numbers below. Use distinct, unused demo emails of your choice.
-- Do not reuse the existing test account. No emails are used for matching.
-- In your SQL Editor copy only, replace each null with the corresponding
-- quoted UUID from Authentication > Users. Keep this mapping for any rerun.
-- The existing signup trigger must already have created all seven profiles.
--
-- This file is atomic. A collision or incomplete mapping stops the whole seed.
-- A complete rerun keeps the original dates, edits, and workflow progress.
begin;
set local time zone 'Europe/Sarajevo';

do $seed$
declare
  v_member1 uuid := null;  -- Lejla Hadžić | +387 60 000 100 | borrower
  v_member2 uuid := null;  -- Emir Marić | +387 60 000 101 | borrower
  v_partner1 uuid := null;  -- Amra Kovač | +387 60 000 102 | sarajevo-mobility-hub
  v_partner2 uuid := null;  -- Mirza Begić | +387 60 000 103 | mostar-community-care
  v_partner3 uuid := null;  -- Dina Savić | +387 60 000 104 | tuzla-care-corner
  v_partner4 uuid := null;  -- Haris Jurić | +387 60 000 105 | banja-luka-home-aid
  v_partner5 uuid := null;  -- Selma Bajrić | +387 60 000 106 | zenica-neighbourhood-point

  demo_ids uuid[] := array[v_member1, v_member2, v_partner1, v_partner2,
                           v_partner3, v_partner4, v_partner5];
  seed_day date := current_date;
  existing_rows integer;
  assigned integer;
begin
  if (select count(distinct uid) from unnest(demo_ids) as ids(uid)) <> 7 then
    raise exception 'Confirm seven different Auth UUIDs in the declaration block.';
  end if;

  -- Lock only the selected profiles until the transaction finishes. An account
  -- with ANY partnership application is excluded, even if its details match.
  perform p.id from public.profiles p where p.id = any(demo_ids) for update;
  if exists (select 1 from public.partner_applications where user_id = any(demo_ids)) then
    raise exception 'A selected account has an application. Use dedicated demo accounts.';
  end if;

  -- Only a full, previously mapped set may be skipped. Never combine a
  -- partial set or a conflicting ID with freshly inserted records.
  select
    (select count(*) from public.partners where id in ('sarajevo-mobility-hub', 'mostar-community-care', 'tuzla-care-corner', 'banja-luka-home-aid', 'zenica-neighbourhood-point')) +
    (select count(*) from public.equipment where id in ('WC-01', 'WA-02', 'CR-03', 'WA-04', 'SC-05',
        'HB-06', 'WC-07', 'WC-08', 'CR-09', 'WA-10',
        'wheelchair-1', 'wheelchair-3', 'wheelchair-6', 'walker-2', 'crutches-2',
        'bathroom-1', 'bathroom-2', 'walker-1', 'walker-3', 'crutches-3',
        'shower-1', 'bed-1', 'bed-2', 'wheelchair-4', 'lift-1',
        'lift-2', 'wheelchair-2', 'wheelchair-5', 'walker-4', 'bathroom-3',
        'bathroom-4', 'crutches-1', 'crutches-4', 'walker-5', 'walker-6',
        'shower-2')) +
    (select count(*) from public.equipment_offers where id in ('O-01', 'O-02', 'O-03', 'O-04')) +
    (select count(*) from public.borrowing_requests where id in ('R-01', 'R-02', 'R-03', 'R-04', 'R-05',
        'R-06')) +
    (select count(*) from public.loans where id in ('L-03', 'L-04', 'L-05')) +
    (select count(*) from public.issues where id in ('I-01'))
  into existing_rows;

  if existing_rows > 0 then
    if existing_rows = 55
       and (select count(*) from public.profiles where (id, partner_id) in (
         (v_partner1, 'sarajevo-mobility-hub'),
         (v_partner2, 'mostar-community-care'),
         (v_partner3, 'tuzla-care-corner'),
         (v_partner4, 'banja-luka-home-aid'),
         (v_partner5, 'zenica-neighbourhood-point')
       )) = 5
       and (select count(*) from public.borrowing_requests where (id, user_id) in (
         ('R-01', v_member1), ('R-02', v_member2), ('R-03', v_member1),
         ('R-04', v_member1), ('R-05', v_member2), ('R-06', v_member2)
       )) = 6
       and (select count(*) from public.equipment_offers where (id, user_id) in (
         ('O-01', v_member1), ('O-02', v_member2), ('O-03', v_member2), ('O-04', v_member2)
       )) = 4
       and exists (select 1 from public.issues where id = 'I-01' and user_id = v_member2)
    then
      raise notice 'Lending fixtures are already present. No changes made.';
      return;
    end if;
    raise exception 'Seed IDs are already in use or the UUID mapping changed. Inspect verification.sql before continuing.';
  end if;

  -- The UUID decides the mapping. The other fields catch transposed UUIDs.
  -- Never edit names, contact details, Auth identities or existing memberships.
  if (select count(*)
      from (values
        (v_member1, 'Lejla Hadžić', '+387 60 000 100'),
        (v_member2, 'Emir Marić', '+387 60 000 101'),
        (v_partner1, 'Amra Kovač', '+387 60 000 102'),
        (v_partner2, 'Mirza Begić', '+387 60 000 103'),
        (v_partner3, 'Dina Savić', '+387 60 000 104'),
        (v_partner4, 'Haris Jurić', '+387 60 000 105'),
        (v_partner5, 'Selma Bajrić', '+387 60 000 106')
      ) as expected(uid, full_name, phone)
      join public.profiles p on p.id = expected.uid
      join auth.users a on a.id = p.id
      where p.name = expected.full_name and p.phone = expected.phone and p.partner_id is null
     ) <> 7 then
    raise exception 'Check each new Auth UUID, profile name, phone and unassigned staff status.';
  end if;

  if exists (select 1 from public.borrowing_requests where user_id = any(demo_ids))
     or exists (select 1 from public.equipment_offers where user_id = any(demo_ids))
     or exists (select 1 from public.issues where user_id = any(demo_ids))
     or exists (select 1 from public.community_posts where author_id = any(demo_ids) or reported_by = any(demo_ids))
     or exists (select 1 from public.community_comments where author_id = any(demo_ids)) then
    raise exception 'One of the mapped profiles already has activity. Use fresh demo accounts.';
  end if;

  -- 1. Original public directory from src/data/partners.ts.
  insert into public.partners
    (id, name, city, address, pickup, hours, phone, email, categories, delivery, description)
  values
    ('sarajevo-mobility-hub', 'Sarajevo Mobility Hub', 'Sarajevo', 'Ulica Lipa 14, 71000 Sarajevo',
     'Ground floor, side entrance', 'Mon–Fri 09:00–17:00', '+387 33 000 101', 'sarajevo@medanet.example',
     array['Wheelchairs', 'Walkers', 'Crutches', 'Bathroom aids'], true,
     'A community organization that lends mobility equipment to families across the Sarajevo area.'),
    ('mostar-community-care', 'Mostar Community Care', 'Mostar', 'Ulica Javora 7, 88000 Mostar',
     'Reception desk', 'Mon–Sat 08:00–14:00', '+387 36 000 202', 'mostar@medanet.example',
     array['Walkers', 'Crutches', 'Shower chairs'], false,
     'Volunteers who check, clean and lend equipment to older residents and their caregivers.'),
    ('tuzla-care-corner', 'Tuzla Care Corner', 'Tuzla', 'Ulica Breza 21, 75000 Tuzla',
     'Back entrance, ring the bell', 'Tue–Fri 10:00–18:00', '+387 35 000 303', 'tuzla@medanet.example',
     array['Hospital beds', 'Wheelchairs', 'Patient lifts'], true,
     'Specialist partner for larger equipment such as hospital beds, including transport and setup by arrangement.'),
    ('banja-luka-home-aid', 'Banja Luka Home Aid', 'Banja Luka', 'Ulica Kestena 3, 78000 Banja Luka',
     'Main entrance', 'Mon–Fri 08:30–16:30', '+387 51 000 404', 'banjaluka@medanet.example',
     array['Wheelchairs', 'Walkers', 'Bathroom aids'], false,
     'Helps people recovering at home find the equipment they need for a few weeks.'),
    ('zenica-neighbourhood-point', 'Zenica Neighbourhood Point', 'Zenica', 'Ulica Jasena 9, 72000 Zenica',
     'Community room, first floor', 'Wed–Sat 09:00–15:00', '+387 32 000 505', 'zenica@medanet.example',
     array['Crutches', 'Walkers', 'Shower chairs'], false,
     'A neighbourhood center that collects donated equipment and lends it to local families.');

  -- Preserve a pending applicant's opportunity to use their organization name.
  if exists (
    select 1 from public.partner_applications a
    join public.partners p on lower(btrim(regexp_replace(a.name, '[[:space:]]+', ' ', 'g')))
                            = lower(btrim(regexp_replace(p.name, '[[:space:]]+', ' ', 'g')))
    where a.status = 'pending' and p.id in ('sarajevo-mobility-hub', 'mostar-community-care', 'tuzla-care-corner', 'banja-luka-home-aid', 'zenica-neighbourhood-point')
  ) then
    raise exception 'A pending application uses a demo organization name. Resolve the name conflict before seeding.';
  end if;

  -- 2. Assign only the five explicitly confirmed staff UUIDs. No applications
  -- are created or reviewed. A failure later also rolls these assignments back.
  update public.profiles p
  set partner_id = staff.org_id
  from (values
    (v_partner1, 'sarajevo-mobility-hub'),
    (v_partner2, 'mostar-community-care'),
    (v_partner3, 'tuzla-care-corner'),
    (v_partner4, 'banja-luka-home-aid'),
    (v_partner5, 'zenica-neighbourhood-point')
  ) as staff(uid, org_id)
  where p.id = staff.uid and p.partner_id is null;
  get diagnostics assigned = row_count;
  if assigned <> 5 then
    raise exception 'Expected five new staff links. No changes saved.';
  end if;

  -- 3. Both forms of contribution from accountSeed.ts. Received offers must
  -- precede the equipment that references them. Contact snapshots are fictional
  -- strings from the original forms, never a lookup against an Auth email.
  insert into public.equipment_offers
    (id, user_id, partner_id, type, name, category, condition, model, size,
     accessories, faults, missing_parts, contact_name, contact_email, contact_phone,
     status, terms, created_at, available_from, owner_deadline, collection_plan,
     latest_return, handover_date)
  values
    ('O-01', v_member1, 'sarajevo-mobility-hub', 'temporary', 'Walking frame', 'Walkers',
     'Good', 'Classic', 'Adult', 'None', 'None', 'None',
     'Lejla Hadžić', 'member1@example.test', '+387 60 000 100', 'pending', false,
     seed_day - 1, seed_day, seed_day + 45, 'Owner collects at reception',
     null, null),
    ('O-02', v_member2, 'sarajevo-mobility-hub', 'donation', 'Travel wheelchair', 'Wheelchairs',
     'Good', 'Classic', 'Adult', 'None', 'None', 'None',
     'Emir Marić', 'member2@example.test', '+387 60 000 101', 'pending', false,
     seed_day - 1, null, null, null,
     null, null),
    ('O-03', v_member2, 'zenica-neighbourhood-point', 'temporary', 'Adjustable crutches', 'Crutches',
     'Good', 'Classic', 'Adult', 'None', 'None', 'None',
     'Emir Marić', 'member2@example.test', '+387 60 000 101', 'received', true,
     seed_day - 12, seed_day - 10, seed_day + 45, 'Owner collects at reception',
     seed_day + 42, seed_day - 10),
    ('O-04', v_member2, 'tuzla-care-corner', 'donation', 'Transit wheelchair', 'Wheelchairs',
     'Good', 'Classic', 'Adult', 'None', 'None', 'None',
     'Emir Marić', 'member2@example.test', '+387 60 000 101', 'received', true,
     seed_day - 12, null, null, null,
     null, seed_day - 10);

  -- 4. Ten older units support classroom loans and offers, outside the
  -- public list. WA-04 is on hold. CR-09 and WC-07 came from O-03 and O-04.
  insert into public.equipment
    (id, partner_id, name, category, condition, model, size, accessories,
     source, offer_id, status, inspected, cleaned, inquiry_only,
     available_from, latest_return, catalog_group)
  values
    ('WC-01', 'sarajevo-mobility-hub', 'Folding wheelchair', 'Wheelchairs',
     'Good', 'Series 01', 'Standard', 'Footrests', 'stock', null,
     'available', true, true, false, seed_day - 100, null, 'legacy'),
    ('WA-02', 'sarajevo-mobility-hub', 'Rolling walker', 'Walkers',
     'Very good', 'Series 02', 'Adjustable', 'Basket', 'stock', null,
     'available', true, true, false, seed_day - 100, null, 'legacy'),
    ('CR-03', 'sarajevo-mobility-hub', 'Forearm crutches', 'Crutches',
     'Good', 'Series 03', 'Adult', 'Wrist straps', 'stock', null,
     'available', true, true, false, seed_day - 100, null, 'legacy'),
    ('WA-04', 'mostar-community-care', 'Lightweight walker', 'Walkers',
     'Good', 'Series 04', 'Small', 'Tray', 'stock', null,
     'hold', false, false, false, seed_day - 100, null, 'legacy'),
    ('SC-05', 'mostar-community-care', 'Shower chair', 'Shower chairs',
     'Fair', 'Series 05', 'Standard', 'Armrests', 'stock', null,
     'available', true, true, false, seed_day - 100, null, 'legacy'),
    ('HB-06', 'tuzla-care-corner', 'Adjustable hospital bed', 'Hospital beds',
     'Good', 'Series 06', 'Single', 'Rails', 'stock', null,
     'available', true, true, true, seed_day - 100, null, 'legacy'),
    ('WC-07', 'tuzla-care-corner', 'Transit wheelchair', 'Wheelchairs',
     'Excellent', 'Series 07', 'Wide', 'Footrests', 'donation', 'O-04',
     'available', true, true, false, seed_day - 10, null, 'legacy'),
    ('WC-08', 'banja-luka-home-aid', 'Manual wheelchair', 'Wheelchairs',
     'Very good', 'Series 08', 'Narrow', 'Cushion', 'stock', null,
     'available', true, true, false, seed_day - 100, null, 'legacy'),
    ('CR-09', 'zenica-neighbourhood-point', 'Adjustable crutches', 'Crutches',
     'Good', 'Series 09', 'Adult', 'Spare tips', 'temporary', 'O-03',
     'available', true, true, false, seed_day - 10, seed_day + 42, 'legacy'),
    ('WA-10', 'zenica-neighbourhood-point', 'Walking frame', 'Walkers',
     'Good', 'Series 10', 'Standard', 'Glides', 'stock', null,
     'available', true, true, false, seed_day - 100, null, 'legacy');

  -- 5. equipment.ts display order with the flags from catalogRelease.ts.
  -- Leave photo_path NULL. EquipmentPhoto.tsx resolves each unchanged ID
  -- through ../assets/equipment/<id>.jpg. No Storage URLs are needed.
  -- Held and inquiry-only curated units still appear in the catalogue.
  insert into public.equipment
    (id, partner_id, name, category, condition, description, status, inspected,
     cleaned, inquiry_only, available_from, catalog_group, catalog_order)
  values
    ('wheelchair-1', 'sarajevo-mobility-hub', 'Manual Wheelchair', 'Wheelchairs', 'Good',
     'Standard wheelchair for everyday mobility.',
     'available', true, true, false, seed_day - 100, 'curated', 1),
    ('wheelchair-3', 'sarajevo-mobility-hub', 'Transport Wheelchair', 'Wheelchairs', 'Very good',
     'Lightweight wheelchair for assisted transport.',
     'hold', true, true, false, seed_day - 100, 'curated', 2),
    ('wheelchair-6', 'sarajevo-mobility-hub', 'Electric Wheelchair', 'Wheelchairs', 'Very good',
     'Powered wheelchair with joystick control for easier mobility.',
     'available', true, true, false, seed_day - 100, 'curated', 3),
    ('walker-2', 'sarajevo-mobility-hub', 'Folding Walker', 'Walkers', 'Good',
     'Foldable walking support for indoor use.',
     'available', true, true, false, seed_day - 100, 'curated', 4),
    ('crutches-2', 'sarajevo-mobility-hub', 'Forearm Crutches', 'Crutches', 'Very good',
     'Adjustable forearm crutches for walking support.',
     'available', true, true, false, seed_day - 100, 'curated', 5),
    ('bathroom-1', 'sarajevo-mobility-hub', 'Raised Toilet Seat', 'Bathroom aids', 'Good',
     'Raised seat that makes sitting down easier.',
     'available', true, true, false, seed_day - 100, 'curated', 6),
    ('bathroom-2', 'sarajevo-mobility-hub', 'Bath Transfer Bench', 'Bathroom aids', 'Very good',
     'Bench designed to assist transfers into a bathtub.',
     'available', true, true, false, seed_day - 100, 'curated', 7),
    ('walker-1', 'mostar-community-care', 'Walking Frame', 'Walkers', 'Very good',
     'Stable walking frame for additional support.',
     'available', true, true, false, seed_day - 100, 'curated', 8),
    ('walker-3', 'mostar-community-care', 'Rollator Walker', 'Walkers', 'Good',
     'Wheeled walker with handles and brakes.',
     'available', true, true, false, seed_day - 100, 'curated', 9),
    ('crutches-3', 'mostar-community-care', 'Underarm Crutches', 'Crutches', 'Good',
     'Adjustable underarm crutches for temporary use.',
     'available', true, true, false, seed_day - 100, 'curated', 10),
    ('shower-1', 'mostar-community-care', 'Shower Chair', 'Shower chairs', 'Very good',
     'Water-resistant chair for seated showering.',
     'hold', true, true, false, seed_day - 100, 'curated', 11),
    ('bed-1', 'tuzla-care-corner', 'Hospital Bed', 'Hospital beds', 'Good',
     'Adjustable bed for home care.',
     'hold', true, true, true, seed_day - 100, 'curated', 12),
    ('bed-2', 'tuzla-care-corner', 'Adjustable Hospital Bed', 'Hospital beds', 'Very good',
     'Care bed with adjustable head and leg sections.',
     'available', true, true, true, seed_day - 100, 'curated', 13),
    ('wheelchair-4', 'tuzla-care-corner', 'Reclining Wheelchair', 'Wheelchairs', 'Good',
     'Wheelchair with an adjustable reclining backrest.',
     'available', true, true, false, seed_day - 100, 'curated', 14),
    ('lift-1', 'tuzla-care-corner', 'Mobile Patient Lift', 'Patient lifts', 'Very good',
     'Patient transfer equipment requiring partner assistance.',
     'available', true, true, true, seed_day - 100, 'curated', 15),
    ('lift-2', 'tuzla-care-corner', 'Compact Patient Lift', 'Patient lifts', 'Good',
     'Compact lifting equipment for assisted transfers.',
     'hold', true, true, true, seed_day - 100, 'curated', 16),
    ('wheelchair-2', 'banja-luka-home-aid', 'Lightweight Wheelchair', 'Wheelchairs', 'Very good',
     'Lightweight wheelchair with a folding frame.',
     'available', true, true, false, seed_day - 100, 'curated', 17),
    ('wheelchair-5', 'banja-luka-home-aid', 'Folding Transit Wheelchair', 'Wheelchairs', 'Good',
     'Compact wheelchair for assisted travel.',
     'available', true, true, false, seed_day - 100, 'curated', 18),
    ('walker-4', 'banja-luka-home-aid', 'Four-Wheel Rollator', 'Walkers', 'Very good',
     'Four-wheel walker with brakes and a resting seat.',
     'available', true, true, false, seed_day - 100, 'curated', 19),
    ('bathroom-3', 'banja-luka-home-aid', 'Toilet Safety Frame', 'Bathroom aids', 'Good',
     'Support frame with handles for toilet transfers.',
     'available', true, true, false, seed_day - 100, 'curated', 20),
    ('bathroom-4', 'banja-luka-home-aid', 'Non-Slip Bath Seat', 'Bathroom aids', 'Good',
     'Bath seat with a non-slip sitting surface.',
     'hold', true, true, false, seed_day - 100, 'curated', 21),
    ('crutches-1', 'zenica-neighbourhood-point', 'Adjustable Crutches', 'Crutches', 'Good',
     'Height-adjustable crutches for walking assistance.',
     'available', true, true, false, seed_day - 100, 'curated', 22),
    ('crutches-4', 'zenica-neighbourhood-point', 'Lightweight Forearm Crutches', 'Crutches', 'Very good',
     'Lightweight crutches with forearm support.',
     'available', true, true, false, seed_day - 100, 'curated', 23),
    ('walker-5', 'zenica-neighbourhood-point', 'Standard Walker', 'Walkers', 'Good',
     'Basic walking frame with four stable legs.',
     'available', true, true, false, seed_day - 100, 'curated', 24),
    ('walker-6', 'zenica-neighbourhood-point', 'Two-Wheel Walker', 'Walkers', 'Very good',
     'Walking frame with two front wheels.',
     'available', true, true, false, seed_day - 100, 'curated', 25),
    ('shower-2', 'zenica-neighbourhood-point', 'Shower Stool', 'Shower chairs', 'Good',
     'Compact stool for seated showering.',
     'available', true, true, false, seed_day - 100, 'curated', 26);

  -- 6. R-01 and R-02 deliberately overlap. Neither pending request reserves WC-01.
  insert into public.borrowing_requests
    (id, user_id, equipment_id, pickup_date, return_date, contact_name,
     contact_email, contact_phone, terms, status, reason, created_at)
  values
    ('R-01', v_member1, 'WC-01', seed_day, seed_day + 7,
     'Lejla Hadžić', 'member1@example.test', '+387 60 000 100', true, 'pending', '', seed_day - 2),
    ('R-02', v_member2, 'WC-01', seed_day + 4, seed_day + 10,
     'Emir Marić', 'member2@example.test', '+387 60 000 101', true, 'pending', '', seed_day),
    ('R-03', v_member1, 'WA-02', seed_day - 5, seed_day + 5,
     'Lejla Hadžić', 'member1@example.test', '+387 60 000 100', true, 'approved', '', seed_day - 7),
    ('R-04', v_member1, 'CR-03', seed_day - 34, seed_day - 20,
     'Lejla Hadžić', 'member1@example.test', '+387 60 000 100', true, 'approved', '', seed_day - 36),
    ('R-05', v_member2, 'WA-04', seed_day - 14, seed_day - 1,
     'Emir Marić', 'member2@example.test', '+387 60 000 101', true, 'approved', '', seed_day - 16),
    ('R-06', v_member2, 'WC-08', seed_day + 3, seed_day + 12,
     'Emir Marić', 'member2@example.test', '+387 60 000 101', true, 'pending', '', seed_day);

  -- 7. Active, returned and overdue examples. Overdue is derived from the
  -- active loan's due date. Each loan starts with an empty extensions array.
  -- The fixture has no loan creation timestamp, so use the pickup day.
  insert into public.loans
    (id, request_id, equipment_id, pickup_date, return_date, status, actual_pickup_date,
     pickup_condition, pickup_accessories, actual_return_date, return_condition,
     return_accessories, return_differences, created_at)
  values
    ('L-03', 'R-03', 'WA-02', seed_day - 5, seed_day + 5, 'active', seed_day - 5,
     'Very good', 'Basket', null, null, null, null, seed_day - 5),
    ('L-04', 'R-04', 'CR-03', seed_day - 34, seed_day - 20, 'returned', seed_day - 34,
     'Good', 'Wrist straps', seed_day - 20, 'Good', 'Wrist straps', 'None', seed_day - 34),
    ('L-05', 'R-05', 'WA-04', seed_day - 14, seed_day - 1, 'active', seed_day - 14,
     'Good', 'Tray', null, null, null, null, seed_day - 14);

  -- 8. The original issue remains open, with no invented resolution.
  insert into public.issues (id, loan_id, user_id, type, notes, status, created_at)
  values
    ('I-01', 'L-05', v_member2, 'Missing parts', 'Tray clip is missing.', 'open', seed_day - 2);
end;
$seed$;

commit;
