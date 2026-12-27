# Phase 7 · Community

The shared project already includes this migration stage. Installation steps are for the owner of a [new demo project](SETUP.md) only.

## Apply once in the Supabase SQL Editor

1. Open the MedaNet project that already has migrations 001–014 and, for all nine verification checks, the demo seeds. Use the project owner's SQL Editor.
2. Open a new query, paste the entire contents of [015_community_actions.sql](migrations/015_community_actions.sql) and click **Run** once. Expect success with no data rows. The transaction creates functions and assigns permissions. It leaves existing discussions and tables intact.
3. In a separate query run all of [community.sql](tests/community.sql). Expect nine **PASS** rows. The query only reads database metadata and checks existing records. If anything says **REVIEW**, check the named permission or seed before testing writes. Do not rerun earlier migrations or seeds.
4. Run the same verification again after browser testing. Extra discussions, comments and reports are allowed. For checks after migration 017, use the [final audit](tests/final_audit.sql).

## How it works

- `src/data/community.ts` requests the public columns allowed by migration 004. Supabase joins replies through the existing post ID relationship. The query requests newest posts first, with ID as a tie-breaker. The page filters by topic and local date range, applies the selected date order and paginates the results. Threads request one ID and show replies oldest first.
- `src/pages/Community.tsx` shares a React hook for loading, cancelling obsolete reads, retrying and disabling duplicate submissions. Successful writes reload the data. Failed writes retain the draft. A lost connection can leave a write unconfirmed, so refresh before sending it again.
- A remote procedure call (RPC) runs a named database function. Signed-in members and partner staff can call `create_community_post`, `create_community_comment` and `report_community_post`. Each public entry point calls a private function with permission to perform that operation. Keep `medanet_private` outside the Data API's exposed schemas.
- The server gets the account ID from the session and copies the current profile name at submission. Earlier names stay as submitted. Historical fictional authors retain their original names without being linked to accounts. The table constraints enforce the five topics, required content and valid discussion links.
- Row level security and column grants still allow public reading while hiding account IDs and reporter details. The first report sets the flag and private details together. Further reports cannot overwrite them. The existing notice stays visible and replies remain open. There is no automatic removal or new review interface.
- Posts and comments are stored in Supabase. The browser keeps the sign-in session. Other tabs need a refresh to see changes.

## Browser checklist

Run `npm run dev` from the repository root and open the address Vite prints. Use fictional content. Test posts, replies and reports persist in the database.

1. Open **/community** in a private window while signed out. Check the four seeded discussions across pages, all five topic filters, both date orders, date ranges and reply counts. Open **/community/p2** and verify its two original replies. Confirm sign-in links replace posting and commenting controls and there is no report button.
2. Open **/community/does-not-exist** and check the missing discussion message and back link.
3. From **/community**, choose **Sign in to post** and sign in as a member. Check the return to the form and profile name. Try a whitespace-only title or message. Then publish one General post with a unique title. Check **All topics** and **General** after refreshing.
4. In a separate browser session, open the new discussion, choose **Sign in to comment or report** and sign in as a partner. Check the same thread reopens. Try a blank reply, then add one reply. Verify the partner name, count and reply after refreshing the member's tab.
5. With the new thread open in both sessions, report it as the partner. Try reporting from the still-open member tab. Reload both. Expect a single notice, no report button and an open comment form. Add a member reply and confirm chronological order. Leave the original fictional posts unreported.
6. Sign out and refresh. Verify the discussion, replies and notice remain public. In DevTools Network inspect the Community API response. Author IDs, reporter identity and report time should be absent.
7. To test failure handling, use DevTools Network to block requests matching `*rest/v1/community_posts*` and reload Community. Expect an error instead of local discussions. Disable blocking and select **Try again**.

## Offline checks

Run `npm run typecheck`, `npm run build` and `node --test tests/lending.test.cjs tests/community.test.cjs`. The Community tests use the installed client with simulated HTTP responses and inspect migration text. They do not execute PostgreSQL or validate live permissions.
