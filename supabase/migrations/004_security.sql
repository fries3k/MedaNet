-- MedaNet 4/4. Run after the schema, constraints and Auth trigger.
-- GRANT controls operations and columns. RLS controls rows. Both must allow
-- a request. Partner staff are authenticated users with a trusted partner_id.
begin;

grant usage on schema public to anon, authenticated;

-- Start from the same closed permissions as 001, even if API defaults changed.
revoke all privileges on table
  public.partners, public.profiles, public.partner_applications,
  public.equipment_offers, public.equipment, public.borrowing_requests,
  public.loans, public.loan_extensions, public.issues, public.ratings,
  public.community_posts, public.community_comments
from public, anon, authenticated, service_role;

-- 1. Personal information. Only the signup trigger creates a profile.
-- Neither the Auth UUID nor the partner assignment appears in the UPDATE grant.
grant select on public.profiles to authenticated;
grant update (name, phone) on public.profiles to authenticated;

create policy profile_read_self on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profile_edit_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and name is not null and phone is not null);

-- 2. Only approved organizations enter the directory. All columns are public.
-- Staff may edit the same details as Account Settings, excluding ID and name.
grant select on public.partners to anon, authenticated;
grant update (city, address, pickup, hours, phone, email, categories, description, delivery)
  on public.partners to authenticated;

create policy directory_read on public.partners
  for select to anon, authenticated using (true);

create policy partner_edit_own on public.partners
  for update to authenticated
  using (id = (select partner_id from public.profiles where id = (select auth.uid())))
  with check (id = (select partner_id from public.profiles where id = (select auth.uid())));

-- 3. A member can submit a new application and see their own decision history.
-- Omit user_id, status, partner_id, reason and timestamps from the API payload.
-- The column grant prevents forging those values, even on a valid applicant row.
grant select on public.partner_applications to authenticated;
grant insert (role, name, city, address, pickup, hours, phone, email, categories, description, delivery)
  on public.partner_applications to authenticated;

create policy applications_read_self on public.partner_applications
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy applications_submit_pending on public.partner_applications
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending' and partner_id is null and reviewed_at is null and reason = ''
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.partner_id is null
    )
    and not exists (
      select 1 from public.partners p
      where lower(btrim(regexp_replace(p.name, '[[:space:]]+', ' ', 'g')))
          = lower(btrim(regexp_replace(partner_applications.name, '[[:space:]]+', ' ', 'g')))
    )
  );

-- No client UPDATE or DELETE on applications. A trusted SQL Editor review will
-- recheck eligibility and approve (create partner, link profile, record decision)
-- in one transaction, or decline with a reason. A decline allows resubmission.
-- No application review function or administrative client role is exposed here.

-- 4. Private lending data. Only SELECT is available in this phase.
-- Later protected operations must check ownership, staff association and
-- conflicts, and disallow staff approving their own borrowing requests.
grant select on table
  public.equipment, public.equipment_offers, public.borrowing_requests,
  public.loans, public.loan_extensions
to authenticated;

-- Shared loan details do not display the reporter's or rater's Auth UUID.
-- The staff dashboard will need a protected lookup for the reporter's name
-- and member search, scoped to records belonging to the staff organization.
grant select (id, loan_id, type, notes, photo_path, status, review_notes, outcome, created_at, updated_at)
  on public.issues to authenticated;
grant select (id, loan_id, rated_by, rating, notes, created_at)
  on public.ratings to authenticated;

-- The later catalog query must serve anon and authenticated equally. Match
-- catalogView.ts: keep curated order, add managed units except inspection and
-- archived, and omit legacy fixtures. Return public item details, partner ID,
-- searchable name/model/category and computed availability labels and dates.
-- Use the existing public description fallback for managed units. Never return
-- raw loans, contacts, hold reasons, inspection notes or internal delivery notes.
-- My Activity separately needs the linked unit ID, name and recall flag even
-- for non-catalog units, and the equipment ID for a member's received offer.
create policy equipment_read_own_organization on public.equipment
  for select to authenticated
  using (partner_id = (select partner_id from public.profiles where id = (select auth.uid())));

create policy offers_read_owner_or_staff on public.equipment_offers
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or partner_id = (select partner_id from public.profiles where id = (select auth.uid()))
  );

-- These subqueries run with the caller's RLS restrictions. Access flows in
-- one direction: profile -> equipment -> request -> loan -> dependent records.
-- A staff member can see a request only through their own inventory, unless
-- they are personally the borrower. No lookup exposes another user's profile.
create policy requests_read_borrower_or_staff on public.borrowing_requests
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.equipment e
      where e.id = borrowing_requests.equipment_id
        and e.partner_id = (select partner_id from public.profiles where id = (select auth.uid()))
    )
  );

create policy loans_read_related_request on public.loans
  for select to authenticated
  using (exists (
    select 1 from public.borrowing_requests r where r.id = loans.request_id
  ));

create policy extensions_read_related_loan on public.loan_extensions
  for select to authenticated
  using (exists (
    select 1 from public.loans l where l.id = loan_extensions.loan_id
  ));

-- LoanDetails displays all issue updates on the visible loan, regardless
-- of which side reported the problem.
create policy issues_read_related_loan on public.issues
  for select to authenticated
  using (exists (
    select 1 from public.loans l where l.id = issues.loan_id
  ));

-- A borrower sees their own member rating. Only the managing organization
-- sees the private staff rating. Visibility of the loan alone is insufficient.
create policy ratings_read_author_or_staff on public.ratings
  for select to authenticated
  using (
    (rated_by = 'member' and user_id = (select auth.uid()) and exists (
      select 1 from public.loans l
      join public.borrowing_requests r on r.id = l.request_id
      where l.id = ratings.loan_id and r.user_id = (select auth.uid())
    ))
    or exists (
      select 1 from public.loans l
      join public.equipment e on e.id = l.equipment_id
      where l.id = ratings.loan_id
        and e.partner_id = (select partner_id from public.profiles where id = (select auth.uid()))
    )
  );

-- 5. Public discussions. Explicit SELECT lists hide Auth IDs, reporter names
-- and report timestamps. Clients must select the named fields instead of *.
grant select (id, author_name, topic, title, body, created_at, reported)
  on public.community_posts to anon, authenticated;
grant select (id, post_id, author_name, text, created_at)
  on public.community_comments to anon, authenticated;

create policy posts_read_public on public.community_posts
  for select to anon, authenticated using (true);

create policy comments_read_public on public.community_comments
  for select to anon, authenticated using (true);

-- No posting, reporting, lending or inventory write privileges until the
-- corresponding protected functions are implemented in later phases.
commit;
