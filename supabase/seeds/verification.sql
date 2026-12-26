-- Phase 3, step 3. Read-only, for the SQL Editor. Expect OK on each row
-- immediately after seeding. Later workflow changes may produce REVIEW.
-- The counts are scoped to fixture IDs so unrelated records do not affect them.
-- R-01 starts on the original seed date, even when checked weeks later.
with expected_units (id, partner_id, group_name, position_no, initial_status, inquiry_only) as (
  values
    ('WC-01', 'sarajevo-mobility-hub', 'legacy', null, 'available', false),
    ('WA-02', 'sarajevo-mobility-hub', 'legacy', null, 'available', false),
    ('CR-03', 'sarajevo-mobility-hub', 'legacy', null, 'available', false),
    ('WA-04', 'mostar-community-care', 'legacy', null, 'hold', false),
    ('SC-05', 'mostar-community-care', 'legacy', null, 'available', false),
    ('HB-06', 'tuzla-care-corner', 'legacy', null, 'available', true),
    ('WC-07', 'tuzla-care-corner', 'legacy', null, 'available', false),
    ('WC-08', 'banja-luka-home-aid', 'legacy', null, 'available', false),
    ('CR-09', 'zenica-neighbourhood-point', 'legacy', null, 'available', false),
    ('WA-10', 'zenica-neighbourhood-point', 'legacy', null, 'available', false),
    ('wheelchair-1', 'sarajevo-mobility-hub', 'curated', 1, 'available', false),
    ('wheelchair-3', 'sarajevo-mobility-hub', 'curated', 2, 'hold', false),
    ('wheelchair-6', 'sarajevo-mobility-hub', 'curated', 3, 'available', false),
    ('walker-2', 'sarajevo-mobility-hub', 'curated', 4, 'available', false),
    ('crutches-2', 'sarajevo-mobility-hub', 'curated', 5, 'available', false),
    ('bathroom-1', 'sarajevo-mobility-hub', 'curated', 6, 'available', false),
    ('bathroom-2', 'sarajevo-mobility-hub', 'curated', 7, 'available', false),
    ('walker-1', 'mostar-community-care', 'curated', 8, 'available', false),
    ('walker-3', 'mostar-community-care', 'curated', 9, 'available', false),
    ('crutches-3', 'mostar-community-care', 'curated', 10, 'available', false),
    ('shower-1', 'mostar-community-care', 'curated', 11, 'hold', false),
    ('bed-1', 'tuzla-care-corner', 'curated', 12, 'hold', true),
    ('bed-2', 'tuzla-care-corner', 'curated', 13, 'available', true),
    ('wheelchair-4', 'tuzla-care-corner', 'curated', 14, 'available', false),
    ('lift-1', 'tuzla-care-corner', 'curated', 15, 'available', true),
    ('lift-2', 'tuzla-care-corner', 'curated', 16, 'hold', true),
    ('wheelchair-2', 'banja-luka-home-aid', 'curated', 17, 'available', false),
    ('wheelchair-5', 'banja-luka-home-aid', 'curated', 18, 'available', false),
    ('walker-4', 'banja-luka-home-aid', 'curated', 19, 'available', false),
    ('bathroom-3', 'banja-luka-home-aid', 'curated', 20, 'available', false),
    ('bathroom-4', 'banja-luka-home-aid', 'curated', 21, 'hold', false),
    ('crutches-1', 'zenica-neighbourhood-point', 'curated', 22, 'available', false),
    ('crutches-4', 'zenica-neighbourhood-point', 'curated', 23, 'available', false),
    ('walker-5', 'zenica-neighbourhood-point', 'curated', 24, 'available', false),
    ('walker-6', 'zenica-neighbourhood-point', 'curated', 25, 'available', false),
    ('shower-2', 'zenica-neighbourhood-point', 'curated', 26, 'available', false)
),
units as (
  select e.*
  from expected_units x join public.equipment e on e.id = x.id
  where e.partner_id = x.partner_id and e.catalog_group = x.group_name
    and e.catalog_order is not distinct from x.position_no
    and e.status = x.initial_status and e.inquiry_only = x.inquiry_only
    and e.photo_path is null
    and e.inspected = (e.id <> 'WA-04') and e.cleaned = (e.id <> 'WA-04')
),
-- Follow real foreign keys. No account selection by email.
members as (
  select r.id as first_request, r.user_id, p.name, p.partner_id
  from public.borrowing_requests r join public.profiles p on p.id = r.user_id
  where r.id in ('R-01', 'R-02')
),
first_day as (
  select pickup_date as d from public.borrowing_requests where id = 'R-01'
),
expected_requests (id, first_request, unit_id, start_day, end_day, initial_status) as (
  values
    ('R-01', 'R-01', 'WC-01', 0, 7, 'pending'),
    ('R-02', 'R-02', 'WC-01', 4, 10, 'pending'),
    ('R-03', 'R-01', 'WA-02', -5, 5, 'approved'),
    ('R-04', 'R-01', 'CR-03', -34, -20, 'approved'),
    ('R-05', 'R-02', 'WA-04', -14, -1, 'approved'),
    ('R-06', 'R-02', 'WC-08', 3, 12, 'pending')
),
-- The reusable seed has no permanent Auth IDs. Match a fixture name only
-- when it identifies exactly one profile. For an exact check (including a
-- renamed or duplicate name), replace the corresponding null in your SQL
-- Editor copy with the quoted Auth UUID from the confirmed seed mapping.
expected_staff (partner_id, full_name, auth_id) as (
  values
    ('sarajevo-mobility-hub', 'Amra Kovač', null::uuid),
    ('mostar-community-care', 'Mirza Begić', null::uuid),
    ('tuzla-care-corner', 'Dina Savić', null::uuid),
    ('banja-luka-home-aid', 'Haris Jurić', null::uuid),
    ('zenica-neighbourhood-point', 'Selma Bajrić', null::uuid)
),
linked_staff as (
  select x.partner_id
  from expected_staff x
  join public.partners org on org.id = x.partner_id
  join public.profiles p on p.id = x.auth_id
    or (x.auth_id is null and p.name = x.full_name)
  group by x.partner_id
  -- Check uniqueness before checking the organization, so a second
  -- same-named profile at a different organization cannot pass unnoticed.
  having count(*) = 1 and count(*) filter (where p.partner_id = x.partner_id) = 1
),
checks (description, expected, actual) as (
  select '01 Partners', 5, count(*) from public.partners
  where (id, name) in (
    ('sarajevo-mobility-hub', 'Sarajevo Mobility Hub'),
    ('mostar-community-care', 'Mostar Community Care'),
    ('tuzla-care-corner', 'Tuzla Care Corner'),
    ('banja-luka-home-aid', 'Banja Luka Home Aid'),
    ('zenica-neighbourhood-point', 'Zenica Neighbourhood Point')
  )
  union all
  select '02 Staff linked to the right partner', 5, count(*) from linked_staff
  union all
  select '03 Distinct borrowers without staff access', 2, count(distinct user_id) from members
  where partner_id is null and (first_request, name) in (('R-01', 'Lejla Hadžić'), ('R-02', 'Emir Marić'))
  union all
  select '04 Curated units in original order with bundled image IDs', 26, count(*) from units
  where catalog_group = 'curated'
  union all
  select '05 Legacy units outside the public catalogue', 10, count(*) from units
  where catalog_group = 'legacy'
  union all
  select '06 Offers with correct owners and destinations', 4, count(*)
  from public.equipment_offers o join members m on m.user_id = o.user_id
  where (o.id, m.first_request, o.partner_id, o.type, o.status) in (
    ('O-01', 'R-01', 'sarajevo-mobility-hub', 'temporary', 'pending'),
    ('O-02', 'R-02', 'sarajevo-mobility-hub', 'donation', 'pending'),
    ('O-03', 'R-02', 'zenica-neighbourhood-point', 'temporary', 'received'),
    ('O-04', 'R-02', 'tuzla-care-corner', 'donation', 'received')
  )
  union all
  select '07 Received offers linked to original equipment', 2, count(*)
  from units e join public.equipment_offers o on e.offer_id = o.id
  where (e.id, o.id) in (('CR-09','O-03'), ('WC-07','O-04'))
    and o.terms and e.latest_return is not distinct from o.latest_return
  union all
  select '08 Requests including both pending WC-01 scenarios', 6, count(*)
  from expected_requests x join public.borrowing_requests r on r.id = x.id
  join members m on m.first_request = x.first_request and m.user_id = r.user_id
  cross join first_day
  where r.equipment_id = x.unit_id and r.status = x.initial_status and r.terms
    and r.pickup_date = d + x.start_day and r.return_date = d + x.end_day
  union all
  select '09 Approved loans with pickup and return records', 3, count(*)
  from public.loans l join public.borrowing_requests r on r.id = l.request_id
  where (l.id, r.id, l.status) in (
    ('L-03','R-03','active'), ('L-04','R-04','returned'), ('L-05','R-05','active')
  ) and r.status = 'approved' and l.actual_pickup_date = r.pickup_date
    and l.return_date = r.return_date and l.pickup_date = r.pickup_date
    and (l.id <> 'L-04' or (l.actual_return_date = r.return_date and l.return_differences = 'None'))
  union all
  select '10 Extensions in original loans', 0, count(*) from public.loan_extensions
  where loan_id in ('L-03','L-04','L-05')
  union all
  select '11 Open issue on held unit WA-04', 1, count(*)
  from public.issues i join public.loans l on l.id = i.loan_id
  join members m on m.user_id = i.user_id
  where i.id = 'I-01' and l.id = 'L-05' and l.equipment_id = 'WA-04' and m.first_request = 'R-02'
    and i.status = 'open' and i.outcome is null and i.notes = 'Tray clip is missing.'
  union all
  select '12 Historical posts', 4, count(*) from public.community_posts
  where author_id is null and (id, author_name, topic) in (
    ('p1', 'Amina H.', 'Borrowing tips'),
    ('p2', 'Lejla B.', 'Caregiving'),
    ('p3', 'Nedim S.', 'Equipment advice'),
    ('p4', 'Sara D.', 'Donating')
  )
  union all
  select '13 Historical replies on the right posts', 4, count(*) from public.community_comments
  where author_id is null and (id, post_id, author_name) in (
    ('c1', 'p1', 'Emir K.'),
    ('c2', 'p2', 'Haris M.'),
    ('c3', 'p2', 'Amina H.'),
    ('c4', 'p4', 'Lejla B.')
  )
)
select description, expected, actual, case when expected = actual then 'OK' else 'REVIEW' end as result
from checks order by description;
