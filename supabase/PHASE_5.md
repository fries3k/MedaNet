# Phase 5 lending and inventory

## Deployment

1. Start with migrations 001–005 and the existing Phase 3 seed. There is no need to rerun them. Use the table owner in the SQL Editor. Keep `medanet_private` outside the Data API's exposed schemas.
2. Run `migrations/006_lending_records.sql` once. It adds scoped snapshots and a public catalogue projection for the stock photo field. Existing catalogue functions remain available.
3. Run `migrations/007_lending_actions.sql` once. It adds the authenticated action entry point and private validation and transition functions. Each file is a transaction. Stop on errors and correct the failed file before continuing.
4. Run `migrations/008_archive_restore.sql` once. Archived units and units in inspection stay out of public results. Restoration resets preparation on the same record and preserves history.
5. Run `tests/lending_permissions.sql` and `tests/public_catalog.sql`. These are read-only. Expect every boolean to be true. The fresh seed starts with 26 public units. The current count follows visible inventory, including managed stock.
6. Start the updated application with `npm run dev`. Existing client settings and the publishable key are sufficient. There are no changes to tables, RLS policies, bundled images or Storage configuration.

## Data flow

The date picker calls `equipment_available`. Submission sends the same unit ID and ISO dates to `lending_action`. PostgreSQL locks that unit and calls `equipment_available` again before creating the request. A competing approval or hold can legitimately change the answer between those calls. Nothing reads the old inventory, loans or issues from browser storage to make a lending decision.

`lending_records(false)` selects a member's own requests, including a minimal unit description for legacy or archived records, and associated loans, extensions and issues. `lending_records(true)` requires a staff profile and returns records scoped to that organization. The issue reporter's display name is available to the relevant staff. Reporter UUIDs, private inventory fields and other borrowers' records stay out of the member projection. Offer contact snapshots are limited to the owner or linked organization.

The React provider is mounted only on protected activity and dashboard routes. It drops old state on identity or workspace changes, reloads after saves and on window focus, and ignores aborted reads. A failed read offers retry. There is no live subscription. Refresh a stale tab before acting. After an uncertain network result, check history before retrying a write.

## State and permissions

- Public functions run with caller permissions. Their private implementations run with a fixed empty search path and schema-qualified tables. Only the public catalogue projection is available anonymously among the new functions. The private implementations check Auth and membership themselves. Internal transition helpers have no client execution grant.
- The action dispatcher locks the current profile for a consistent staff assignment and the authorized equipment row before related decisions. Actor and organization come from Auth and profiles. A member can cancel their pending request. Organization staff can decline with a reason or approve. Nobody can approve their own request or extension.
- Pending requests do not reserve dates. The partial unique index rejects identical pending requests by one person. The existing exclusion constraint prevents overlapping active and reserved ranges, including the return day. An overdue active loan blocks further reservations even beyond its expected return. A new request must target public equipment. Approval can still honor pre-existing legacy requests whose return day has not passed.
- The Sarajevo calendar determines today. A future reservation leaves earlier days available. The inventory screen reports today's status while edit and archive checks consider all commitments. A recall stops new bookings and extensions. Existing reservations can still be honored as in the original workflow. Collection requires no open issue or outstanding commitment.
- Pickup records the existing condition and accessories within the reservation. An extension decision applies to the pending extension ID. Approval checks all other bookings and the owner's deadline. Return records the existing three fields, closes a pending extension and puts the unit on hold. Reporting an issue also resets preparation. Resolution alone does not republish equipment. Inspection, cleaning and publication remain separate existing actions.
- The existing 200 KB PNG, JPEG or WebP form data URLs use the existing text photo fields. The public projection returns only managed stock photos. Issue attachments remain limited to loan participants and staff. Curated units retain their bundled JPGs. Inline images increase transfer sizes, which is a limitation of this demo.

## Staged data

The old `medanet.accounts.v1` snapshot stays intact. No local lending history, user IDs or inventory changes are imported. Unlinked offer forms and decisions remain local in `medanet.offers.v1`, starting with existing local offers or the two pending classroom fixtures on a fresh browser. Community data remains separate. Local handover records the contribution only. It cannot create shared inventory using unverified ownership. Older browser-only equipment links cannot authorize collection from shared inventory. Verify and reconcile them during the offers phase.

The two already-linked demo offers O-03 and O-04 use the database relationships. The owner can recall linked temporary equipment and the organization can record collection atomically with the inventory change. Local duplicates of these links are ignored.

## Verification

- Run `node --test tests/lending.test.cjs` from the project root. It uses the installed TypeScript compiler, a mock transport and server-rendered React views. It checks December 27, 2026 through January 3, 2027 with a stale local hold and open issue, RPC failures, action routing, the dashboard, activity, images, local isolation and static SQL contracts. These checks cannot prove PostgreSQL execution or authorization.
- In a **disposable seeded test database only**, run all of `tests/lending_workflows.sql` together as the owner. It temporarily assumes the authenticated role and switches between fixture accounts inside a transaction. It needs fresh Phase 3 relationships and an available `wheelchair-1`. It uses today through today plus seven for repeatability. Expect PASS and rollback. An exception identifies a failed assertion or an incompatible fixture. Roll back an open failed transaction before retrying. Never run fragments or replace rollback with commit.
- For a concurrent test on that disposable database, submit two requests from different accounts for ranges sharing one day. Open the organization dashboard in two sessions, then approve both requests close together. Only one should reserve the unit. The other must remain pending. Verify that the losing approval did not create a second loan.
- For a browser smoke test, open `/equipment/wheelchair-1` signed out and confirm the Sarajevo partner and image. Sign in as a borrower and request a free range starting today. Check My Activity after refresh. Use the Sarajevo staff account to approve and record pickup. Request and decide an extension, report an issue and return the unit. Check that it remains held until resolution, inspection, cleaning and publication. Verify borrower history and check that another organization cannot see these records.
