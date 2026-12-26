-- MedaNet 2/4. Run after 001_schema.sql.
-- Constraints cover facts that stay true over time. "Today", overdue loans,
-- cross-table status transitions and user permissions need checks at action time.
begin;

-- Supabase provides the extensions schema. GiST needs text equality as well
-- as range overlap so it can compare bookings for the same physical unit.
create extension if not exists btree_gist with schema extensions;
set local search_path = pg_catalog, extensions, public;

-- Match trim() in the forms. The regular expression \S requires at least
-- one non-whitespace character. coalesce treats a missing required value as
-- empty, because PostgreSQL CHECK accepts a null comparison.
alter table public.profiles
  add constraint profile_name_valid check (length(regexp_replace(name, '^\s+|\s+$', '', 'g')) >= 2),
  add constraint profile_phone_valid check (
    phone ~ '^[+()0-9 .-]+$' and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 6
  );

alter table public.partners
  add constraint partner_details_required check (
    length(regexp_replace(name, '^\s+|\s+$', '', 'g')) >= 2 and city ~ '\S' and address ~ '\S'
    and pickup ~ '\S' and hours ~ '\S'
    and phone ~ '^[+()0-9 .-]+$' and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 6
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  add constraint partner_categories_required check (
    cardinality(categories) > 0 and array_ndims(categories) = 1
    and array_position(categories, null) is null
    and array_to_string(categories, ',') !~ '(^|,)\s*(,|$)'
  );

-- Match organizationName() in accounts.ts: ignore case and repeated spaces.
create unique index partners_normalized_name on public.partners
  (lower(btrim(regexp_replace(name, '[[:space:]]+', ' ', 'g'))));

alter table public.partner_applications
  add constraint application_details_required check (
    role ~ '\S' and length(regexp_replace(name, '^\s+|\s+$', '', 'g')) >= 2 and city ~ '\S'
    and address ~ '\S' and pickup ~ '\S' and hours ~ '\S'
    and phone ~ '^[+()0-9 .-]+$' and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 6
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  add constraint application_categories_required check (
    cardinality(categories) > 0 and array_ndims(categories) = 1
    and array_position(categories, null) is null
    and array_to_string(categories, ',') !~ '(^|,)\s*(,|$)'
  ),
  add constraint application_decision_valid check (
    (status = 'pending' and partner_id is null and reviewed_at is null and reason = '')
    or (status = 'approved' and partner_id is not null and reviewed_at is not null)
    or (status = 'declined' and partner_id is null and reviewed_at is not null and reason ~ '\S')
  ),
  add constraint application_review_date check (reviewed_at >= created_at);

-- A declined application is retained. It does not prevent a new submission.
create unique index one_pending_application on public.partner_applications (user_id)
  where status = 'pending';

alter table public.equipment_offers
  add constraint offer_details_required check (
    name ~ '\S' and category ~ '\S' and condition ~ '\S'
    and contact_name ~ '\S' and contact_phone ~ '\S' and contact_email ~ '\S'
  ),
  add constraint offer_status_valid check (status in (
    'pending', 'accepted', 'declined', 'referred', 'withdrawn',
    'received', 'recall requested', 'collected'
  )),
  add constraint offer_type_and_window check (
    (type = 'donation' and available_from is null and owner_deadline is null
      and collection_plan is null and latest_return is null
      and recall_date is null and status not in ('recall requested', 'collected'))
    or
    (type = 'temporary' and available_from is not null and owner_deadline is not null
      and owner_deadline > available_from and coalesce(collection_plan, '') ~ '\S'
      and (latest_return is null or (latest_return >= available_from and latest_return < owner_deadline))
      and (handover_date is null or latest_return is not null))
  ),
  add constraint offer_review_valid check (
    (status <> 'accepted' or coalesce(instructions, '') ~ '\S')
    and (status not in ('declined', 'referred') or coalesce(reason, '') ~ '\S')
    and (decided_at is null or decided_at >= created_at)
  ),
  add constraint offer_handover_valid check (
    (status in ('received', 'recall requested', 'collected') and terms and handover_date is not null)
    or (status not in ('received', 'recall requested', 'collected') and not terms and handover_date is null)
  ),
  add constraint offer_collection_valid check (
    (status <> 'recall requested' or recall_date is not null)
    and (recall_date is null or (status in ('recall requested', 'collected') and recall_date >= handover_date))
    and (
      (status = 'collected' and collection_date is not null and collection_date >= handover_date
        and collection_date >= coalesce(recall_date, handover_date) and coalesce(collection_notes, '') ~ '\S')
      or (status <> 'collected' and collection_date is null and collection_notes is null)
    )
  );

create unique index one_matching_pending_offer
  on public.equipment_offers (user_id, partner_id, name, model, type)
  where status = 'pending';

alter table public.equipment
  add constraint equipment_details_required check (
    name ~ '\S' and category ~ '\S' and condition ~ '\S'
  ),
  add constraint equipment_status_valid check (status in ('inspection', 'available', 'hold', 'archived')),
  add constraint equipment_source_valid check (
    (source = 'stock' and offer_id is null)
    or (source in ('temporary', 'donation') and offer_id is not null)
  ),
  add constraint equipment_window_valid check (
    (latest_return is null or latest_return >= available_from)
    and (source <> 'temporary' or latest_return is not null)
    and (not recalled or source = 'temporary')
  ),
  -- A hold resets the flags, but previous dates can remain. Inspect records
  -- findings without changing the cleaning date. Mark cleaned takes no input.
  -- Classroom fixtures can be prepared without a dated inspection.
  add constraint equipment_preparation_valid check (
    (not cleaned or inspected)
    and (status <> 'available' or (inspected and cleaned))
    and (inspection_date is null or coalesce(inspection_notes, '') ~ '\S')
  ),
  add constraint equipment_catalog_valid check (
    (catalog_group = 'curated' and catalog_order is not null and catalog_order > 0)
    or (catalog_group in ('legacy', 'managed') and catalog_order is null)
  ),
  add constraint equipment_catalog_order_unique unique (catalog_order);

alter table public.borrowing_requests
  add constraint request_terms_accepted check (terms),
  add constraint request_contact_required check (
    contact_name ~ '\S' and contact_email ~ '\S' and contact_phone ~ '\S'
  ),
  add constraint request_dates_valid check (return_date >= pickup_date),
  add constraint request_status_valid check (status in ('pending', 'approved', 'declined', 'canceled')),
  add constraint request_decision_valid check (
    (status <> 'declined' or coalesce(reason, '') ~ '\S')
    and (decided_at is null or (status <> 'pending' and decided_at >= created_at))
  );

-- Different members can request overlapping dates. Requests do not reserve stock.
create unique index one_matching_pending_request
  on public.borrowing_requests (user_id, equipment_id, pickup_date, return_date)
  where status = 'pending';

alter table public.loans
  add constraint loan_status_valid check (status in ('reserved', 'active', 'returned')),
  add constraint loan_dates_valid check (
    return_date >= pickup_date
    and (actual_pickup_date is null or actual_pickup_date between pickup_date and return_date)
    and (actual_return_date is null or actual_return_date >= actual_pickup_date)
  ),
  add constraint loan_archive_valid check (not archived or status = 'returned'),
  add constraint loan_pickup_snapshot check (
    (status = 'reserved' and actual_pickup_date is null and pickup_condition is null and pickup_accessories is null)
    or (status in ('active', 'returned') and actual_pickup_date is not null
        and coalesce(pickup_condition, '') ~ '\S' and coalesce(pickup_accessories, '') ~ '\S')
  ),
  add constraint loan_return_snapshot check (
    (status <> 'returned' and actual_return_date is null and return_condition is null
      and return_accessories is null and return_differences is null)
    or (status = 'returned' and actual_return_date is not null
      and coalesce(return_condition, '') ~ '\S' and coalesce(return_accessories, '') ~ '\S'
      and coalesce(return_differences, '') ~ '\S')
  ),
  -- [] includes both dates: another reservation cannot start on the return day.
  -- This also protects against two concurrent approvals or an overlapping extension.
  add constraint no_overlapping_live_loans exclude using gist (
    equipment_id with =,
    daterange(pickup_date, return_date, '[]') with &&
  ) where (status in ('reserved', 'active'));

-- A late return must never allow a second physical pickup. Future approval
-- functions must also reject new reservations while an active loan is overdue.
create unique index one_active_loan_per_unit on public.loans (equipment_id)
  where status = 'active';

alter table public.loan_extensions
  add constraint extension_reason_required check (reason ~ '\S'),
  add constraint extension_decision_valid check (
    (status in ('pending', 'closed on return') and decision is null and decided_at is null)
    or (status in ('approved', 'declined') and coalesce(decision, '') ~ '\S'
        and decided_at is not null and decided_at >= created_at)
  ),
  -- Compare calendar dates directly. Also check the loan's current due date
  -- in the future protected operation, as updateLoan does.
  add constraint extension_date_valid check (requested_date > created_at);

create unique index one_pending_extension on public.loan_extensions (loan_id)
  where status = 'pending';

alter table public.issues
  add constraint issue_details_required check (type ~ '\S' and notes ~ '\S'),
  add constraint issue_status_valid check (
    status = 'open'
    or (status = 'in review' and coalesce(review_notes, '') ~ '\S')
    or (status = 'resolved' and coalesce(outcome, '') ~ '\S')
  ),
  add constraint issue_update_date check (updated_at >= created_at);

alter table public.ratings
  add constraint rating_side_valid check (rated_by in ('member', 'partner')),
  add constraint rating_value_valid check (rating between 1 and 5);

alter table public.community_posts
  add constraint post_content_required check (
    author_name ~ '\S' and title ~ '\S' and body ~ '\S'
  ),
  add constraint post_topic_valid check (
    topic in ('Borrowing tips', 'Caregiving', 'Equipment advice', 'Donating', 'General')
  ),
  -- Historical discussions have fixed fictional display dates and no Auth
  -- author. They can be reported even if that date is ahead of the real clock.
  add constraint post_report_valid check (
    (not reported and reported_by is null and reporter_name is null and reported_at is null)
    or (reported and reported_by is not null and coalesce(reporter_name, '') ~ '\S'
        and reported_at is not null and (author_id is null or reported_at >= created_at))
  );

alter table public.community_comments
  add constraint comment_content_required check (author_name ~ '\S' and text ~ '\S');

-- Index frequent joins, owner lookups, dashboard filters and ordered lists.
-- Primary keys, unique constraints and the exclusion constraint already add indexes.
create index profiles_partner_idx on public.profiles (partner_id);
create index applications_user_idx on public.partner_applications (user_id, created_at desc);
create index applications_partner_idx on public.partner_applications (partner_id);
create index equipment_partner_idx on public.equipment (partner_id, status);
create index offers_user_idx on public.equipment_offers (user_id, created_at desc);
create index offers_partner_idx on public.equipment_offers (partner_id, status);
create index requests_user_idx on public.borrowing_requests (user_id, created_at desc);
create index requests_equipment_idx on public.borrowing_requests (equipment_id, status);
create index loans_equipment_idx on public.loans (equipment_id, status);
create index extensions_loan_idx on public.loan_extensions (loan_id, created_at);
create index issues_loan_idx on public.issues (loan_id, status);
create index issues_reporter_idx on public.issues (user_id);
create index ratings_user_idx on public.ratings (user_id);
create index posts_created_idx on public.community_posts (created_at desc);
create index posts_author_idx on public.community_posts (author_id);
create index posts_reporter_idx on public.community_posts (reported_by);
create index comments_post_idx on public.community_comments (post_id, created_at);
create index comments_author_idx on public.community_comments (author_id);

commit;
