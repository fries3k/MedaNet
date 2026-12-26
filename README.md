# MedaNet

MedaNet is a React and TypeScript classroom prototype for borrowing and offering medical equipment through local organizations in Bosnia and Herzegovina. Supabase handles accounts, organization membership, the partner directory, equipment, borrowing and issue reporting. Use fictional test data.

## Run locally

Use Node.js 24 and npm. Copy `.env.example` to `.env.local` if needed and fill in the project URL and publishable key. Never put privileged keys in Vite variables. The demo project uses migrations 001–015 and email/password signup with email confirmation disabled. From the project root, run `npm ci` to install the versions in the lockfile, then `npm run dev`. Open the local address printed by Vite. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

Use `npm run typecheck` for strict TypeScript checks without generating files. The command `npm run build` runs the same checks before Vite creates the production files in `dist/`. Use `npm run preview` to serve that build. Run the offline tests with `node --test tests/lending.test.cjs tests/community.test.cjs`.

Browser storage belongs to the current origin, including its port. Development and preview can show different local discussions. Use the same browser profile and origin to revisit saved data.

## Where to edit

| File or folder | Purpose |
| --- | --- |
| `src/main.tsx` | Styles, StrictMode, router and account provider |
| `src/App.tsx` | Route list, shared header and footer, document titles, and cross-page anchors |
| `src/navigation.ts` | Public navigation and shared borrow, offer, and partner destinations |
| `src/types/` | Account, equipment, lending, community and storage types |
| `src/data/` | Demo records, local storage, account operations, availability and lending rules |
| `src/components/` | Header, footer, brand, icons, page sections, and link-based tabs |
| `src/pages/Home.tsx` | Homepage reading order, mission, contributions, and invitation for organizations |
| `src/pages/home/` | Hero, borrowing steps, and location banner |
| `src/pages/` | Public pages, account forms, member activity and partner dashboard |
| `src/accounts.css` | Account, authentication and dashboard styles |
| `src/styles.css` | Tailwind theme, local typefaces, shared width, controls, section styles, and responsive behavior |
| `src/assets/` | Local images and fonts |

## Destinations

| Area | Routes |
| --- | --- |
| Home | `/` |
| Borrow | `/equipment`, `/borrow/how-it-works`, `/equipment/:id` |
| Offer | `/offer-equipment` |
| Community | `/community`, `/community/:id` |
| Resources | `/resources`, `/resources/faq`, `/resources/guides` |
| Partners | `/partners`, `/partners/:id` |
| About | `/about#our-mission`, `/about#become-a-lending-partner`, `/contact` |
| Account | `/sign-in`, `/register`, `/account/settings`, `/account/activity` |
| Partner staff | `/partner/dashboard` |
| Policies | `/terms`, `/privacy` |

The short paths `/borrow` and `/offer` redirect to the existing catalog and offer URLs. The earlier activity and dashboard URLs also redirect. Activity and dashboard sections use the `tab` query parameter, so a selected section survives refresh and can be bookmarked.

## Phase 4 public catalog

With the seeded database from Phase 3, run `supabase/migrations/005_public_catalog.sql` once as the table owner in the Supabase SQL Editor. Keep `medanet_private` outside the exposed schemas. After 008, run `supabase/tests/public_catalog.sql` to check current visibility, permissions, order, filters and availability.

Signed-out and signed-in visitors read the same partner directory and public catalog. The catalog starts with 26 curated units in release order. It excludes the ten legacy units and includes published or held managed units. Dates use the Sarajevo calendar. A failed request displays an error and a retry button.

## Phase 5 lending

After 005, run `006_lending_records.sql`, `007_lending_actions.sql` and `008_archive_restore.sql` in order. Archived units remain in inventory. Restore returns them to inspection until staff inspect, clean and publish them. Check [Phase 5 setup and validation](supabase/PHASE_5.md) for test environments, permissions and remaining local data.

## Account and storage boundaries

- Supabase Auth persists the session. Its initial session event starts profile loading. Name and phone come from the signup trigger, email from Auth, and staff access from the verified profile's `partner_id` and matching database organization. Email changes may require confirmation. Profile and email saves are separate operations.
- Applications and organization changes use Supabase. Account settings show the latest decision. Only a trusted reviewer can approve a partner outside the app. Refresh after a manual decision to reload access.
- Submission checks availability inside the database transaction. My Activity and the dashboard read Supabase. Older browser records remain untouched and are never imported into lending.
- Local fixtures keep their original IDs for inventory and history. Old session IDs, credentials, staff flags and local applications cannot sign anyone in or grant access. Register a fresh account even if the same email existed locally. Old accounts and records are never linked by email.
- Contributions and private photos use Supabase. Apply 009–013 after 008, then follow the Vault setup before 014. See [Phase 6](supabase/PHASE_6.md) for storage permissions and checks.
- Community discussions use Supabase. Apply 015 after 014. See [Phase 7](supabase/PHASE_7.md) for verification and browser tests. Existing browser records are neither imported nor erased.

## Images, map, and credits

The homepage artwork was generated for this implementation using the built-in image generation tool. It is illustrative and does not depict actual MedaNet members or partner locations.

| Local asset in `src/assets/` | Art direction |
| --- | --- |
| `field.webp` | Current hero photograph |
| `homecoming.webp` | Current mission illustration |
| `find-an-item.webp`, `request-dates.webp`, `pickup-return.webp` | A coordinated screen-print sequence showing a catalog, calendar, and walker ready for pickup |
| `mission.webp`, `contribute.webp` | Two community interactions in forest ink on sage and petal backgrounds |
| `location-map.webp` | Temporary decorative street map inspired by a river valley, without labels or markers |

To change the map, replace **`src/assets/location-map.webp`** or change the image import in **`src/pages/home/LocationBanner.tsx`**. The white overlay, heading, pin, and catalog link are rendered separately. If a replacement map or illustration requires attribution, put its visible credit in the banner or shared footer.

DM Sans and Poppins are served locally. The SIL Open Font License files are included in `public/font-licenses/` and copied into the production build.
