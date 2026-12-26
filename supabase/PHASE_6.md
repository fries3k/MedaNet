# Phase 6 study guide — equipment contributions

## Installation

Apply 009_offer_photos.sql and then 010_contributions.sql in the SQL Editor as the owner used for migrations 001–008. Then run 011_catalog_photos.sql, 012_catalog_photo_workflow.sql and 013_catalog_photo_downloads.sql. Follow the instructions below before applying the replacement 014. Run each file in full. Stop if any transaction fails. Deploy the matching frontend after all migrations because the workspace response now contains `offers` instead of `linkedOffers`. Keep medanet_private outside exposed schemas.

009 creates a dedicated private Storage bucket named `offer-photos` with a 204800-byte limit and JPEG, PNG and WebP MIME types. It checks existing configuration instead of overwriting it. If a bucket with this ID already exists, confirm that it is dedicated to this application and that its settings match before proceeding. Browser clients still use the existing publishable key.

Run `tests/contributions.sql` as owner. The booleans should all be true. Counts depend on activity. The query checks grants, policy presence, bucket settings, ownership, inventory links, temporary dates and missing photos. It cannot simulate an authenticated Storage request. Also rerun the read-only lending_permissions.sql and public_catalog.sql checks.

## Published photographs with 014

1. In the same project, create a dedicated secret key in Project Settings → API Keys. In the Supabase Vault dashboard add two secrets. Use `medanet_url` for the project URL (https://PROJECTREF.supabase.co without a trailing slash) and `medanet_storage_key` for the new sb_secret_ key. Keep both entries under trusted owner control. The key has elevated access. Never paste it into the SQL editor, Vite, source control or chat.
2. Run migrations/014_public_equipment_photos.sql once as owner, even if the former 014 ran. The script installs http and pg_cron if absent and creates a dedicated public bucket. An existing bucket of the same name stops the migration to protect unrelated files. No Edge Function or separate backfill is needed.
3. Deploy the updated frontend. After the first 10-second cycle, run the three queries in tests/catalog_photos.sql separately. If necessary, run `select medanet_private.sync_equipment_photos();` as owner to retry immediately. For errors check the project URL, Vault entries, Cron history and Storage logs. Never share request headers.
4. Test signed out and signed in. In Network select All or Img. On the card and detail page expect HTTP 200 from /storage/v1/object/public/equipment-photos/published/ for each ready copy. Original photos remain available only in the authorized workspace.

The submission checkbox resets on file changes. The browser redraws an authorized image as a JPEG up to 200 KB before uploading it privately. A partner replacement takes priority. Missing prepared JPEGs for eligible older permissions are generated when the partner dashboard opens. A missing permission is never inferred from an equipment name, receipt or publication. A private photo alone cannot authorize a public copy.

The owner-only Cron job compares eligible JPEGs with the public bucket every 10 seconds. It uses the Storage API for copying and removal. Only generated copies under published/ are removed. Private source files stay intact. A new source path generates a new public URL. The catalogue checks eligibility on each fetch. Test archiving, collection and consent withdrawal by checking that a refreshed listing drops the image and the generated object disappears after a successful job. A partner replacement is independent of contributor consent.

Public URLs allow anyone with the URL to read the copy. A link can remain usable until cleanup succeeds and CDN or browser caches expire. Monitor failed jobs because a stopped job delays revocation. Downloaded copies cannot be recalled. Keep this bucket dedicated to MedaNet.

## From form to inventory

The existing form passes an optional File. A temporary browser object URL previews it. The Storage client uploads the file under the contributor's Auth UUID with a random filename. The RPC receives paths and permission. It checks the uploader, bucket, MIME type and size using storage metadata. A unique index prevents reuse. Offer photos are never copied into public inventory. The stock and issue attachment mechanisms from Phase 5 are unchanged.

The offer RPC derives the account and staff organization from Auth and profiles. Existing table RLS and read-only client grants remain in force. Only the authenticated API wrapper and its checked private implementation have client execution grants. Contact details remain snapshots. A partial unique index from 002 prevents duplicate matching pending offers.

- A contributor may withdraw a pending or accepted offer.
- Staff at the selected organization may accept with instructions, decline with a reason or refer to a specialist. A pending offer creates no inventory.
- Handover locks the offer and requires accepted status and the existing terms confirmation. It inserts one managed unit in inspection and updates the offer to received in the same transaction. The unique offer ID and composite foreign key protect against duplicate or misdirected inventory. Concurrent withdrawal and receipt cannot both succeed.
- Permanent donations transfer at receipt and appear in contribution history. Temporary offers keep the availability start and agreed collection plan. The partner may shorten the deadline. The last permitted borrower return must be on or after the start and today, and strictly earlier than the agreed deadline.
- Existing inspection, cleaning and publication actions control public visibility. Specialist items retain inquiry-only handling. A recall pauses new commitments and extensions while preserving existing loans and reservations. Collection requires all commitments and issues to be finished and archives the linked unit. Temporary units cannot be independently archived or restored.

## Privacy and failure handling

The owner and receiving staff see the offer through their respective activity snapshots. Storage reads require an offer row visible through the same RLS policy. Opening item details downloads the image with the current session. Closing the panel releases the object URL. There are no permanent public photo URLs. Browser clients cannot overwrite or delete objects. See [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control).

Storage and a database transaction cannot commit atomically. Failed uploads stop submission. A successful upload followed by a rejected or interrupted RPC can leave a private, unlinked object. The read-only check counts these objects. Check activity before retrying an uncertain submission. Never delete a recent upload while submission may still be running. No automatic cleanup or import of old browser data occurs. Community posts remain local.

## Manual regression checks

Use fictional accounts and photos. Test both offer types, withdrawal before and after acceptance, rejection and referral. Refresh both accounts after decisions. Verify that unrelated users and another partner cannot see the records or download the photo. Confirm a double handover cannot create two units. Inspect, clean and publish a received unit. Check its public listing with and without consent, then test optional partner replacement. Try dates beyond the temporary limit. Recall with an existing reservation, finish pickup and return, resolve any issue, then collect. Confirm the offer enters history and the unit is archived. Check the original wheelchair, bundled images, and archive and restore controls.

Run `node --test tests/lending.test.cjs` for isolated client tests. These use mocked network responses, React rendering and static SQL checks. They do not execute migrations, Storage policies or concurrent PostgreSQL transactions.
