# Phase 8 · Manual partner reviews

The shared project already includes this migration stage. Installation steps are for the owner of a [new demo project](SETUP.md) only.

## Set up once

In MedaNet's Supabase SQL Editor, use the **postgres** role. After 015, run all of [016_partner_application_review.sql](migrations/016_partner_application_review.sql) once. This installs the function without reviewing any applications. Run [partner_review.sql](tests/partner_review.sql) separately. Expect eight PASS rows. Investigate any REVIEW before deciding applications.

## Review a submission

Run each query separately. Keep applicant details private. Check that the applicant represents the organization and that its contact details are suitable for the public directory.

```sql
select a.id as application_id, a.created_at, p.name as applicant, a.role,
       a.name as organization, a.city, a.address, a.pickup, a.hours,
       a.phone, a.email, a.categories, a.description, a.delivery
from public.partner_applications a
join public.profiles p on p.id = a.user_id
where a.status = 'pending'
order by a.created_at, a.id;
```

Copy **application_id** from the intended row. Replace the placeholder in **one** of the following queries.

### Approve

```sql
select medanet_private.review_partner_application(
  'APPLICATION-UUID', 'approved'
);
```

Expect `approved`. The function creates the directory entry, links the applicant's profile and records the decision together. If anything fails, the whole call rolls back. An existing name, even with different case or extra spaces, blocks creation. Never link the applicant to an existing partner by name.

### Decline

```sql
select medanet_private.review_partner_application(
  'APPLICATION-UUID', 'declined', 'Please provide the correct pickup address.'
);
```

Replace the example with a nonblank reason the applicant can read. Expect `declined`. The account remains a member and can submit again. A new application gets a new ID. A completed review cannot be repeated.

## Browser test

Use a demo member and an organization you intend to keep. Successful decisions persist.

1. Follow **Become a lending partner** to `/account/settings#partner-application` and submit a unique organization. Refresh and check pending status. The dashboard should remain inaccessible.
2. Decline the test application. Refresh settings, confirm the reason and resubmit. Use the new application ID for approval.
3. Refresh MedaNet. Open **Partner dashboard** and check the new public directory entry. If demo data was installed, confirm the five seeded organizations remain.
4. Repeat the same approval. Expect an already-reviewed error and no second organization. Rerun the verification query.
5. To test duplicate names, have two demo members submit the same unused name before either is approved. Approve one. The second approval must fail and leave that application pending for a separate decision.

The application uses existing profile permissions after refresh. Only a trusted operator using the SQL Editor's postgres role should run reviews. No frontend key or dashboard configuration is required.
