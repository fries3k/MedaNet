# MedaNet

MedaNet is a React and TypeScript classroom prototype for borrowing and offering medical equipment through local organizations in Bosnia and Herzegovina. Supabase handles accounts, organization membership, the partner directory and public equipment browsing. Use fictional test data.

## Run locally

Use Node.js 24 and npm. Copy `.env.example` to `.env.local` if needed and fill in the project URL and publishable key. Never put privileged keys in Vite variables. The demo project uses migrations 001–005 and email/password signup with email confirmation disabled. From the project root, run `npm ci` to install the versions in the lockfile, then `npm run dev`. Open the local address printed by Vite. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

Use `npm run typecheck` for strict TypeScript checks without generating files. The command `npm run build` runs the same checks before Vite creates the production files in `dist/`. Use `npm run preview` to serve that build. The project has no lint or test script.

Browser storage belongs to the current origin, including its port. Development and preview can show different demo records. Use the same browser profile and origin to revisit saved data.

## Where to edit

| File or folder | Purpose |
| --- | --- |
| `src/main.tsx` | Catalog setup, styles, StrictMode, router and account provider |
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

With the seeded database from Phase 3, run `supabase/migrations/005_public_catalog.sql` once as the table owner in the Supabase SQL Editor. Keep `medanet_private` outside the exposed schemas. Run `supabase/tests/public_catalog.sql` to check the demo counts, permissions, order, filters and availability.

Signed-out and signed-in visitors read the same partner directory and public catalog. The catalog starts with 26 curated units in release order. It excludes the ten legacy units and includes published or held managed units. Dates use the Sarajevo calendar. A failed request displays an error and a retry button.

## Account and storage boundaries

- Supabase Auth persists the session. Its initial session event starts profile loading. Name and phone come from the signup trigger, email from Auth, and staff access from the verified profile's `partner_id` and matching database organization. Email changes may require confirmation. Profile and email saves are separate operations.
- Applications and organization changes use Supabase. Account settings show the latest decision. Only a trusted reviewer can approve a partner outside the app. Refresh after a manual decision to reload access.
- The borrowing form checks Supabase again before saving a local request. The browser can still reject a request because of local inventory or commitments. Local approval, pickup, return and inventory changes neither reserve database dates nor update public listings. A database unit missing from local inventory cannot be requested yet.
- Local fixtures keep their original IDs for inventory and history. Old session IDs, credentials, staff flags and local applications cannot sign anyone in or grant access. Register a fresh account even if the same email existed locally. Old accounts and records are never linked by email.
- Inventory, offers, borrowing, issues and discussion posts stay in `medanet.accounts.v1` and `medanet-community-posts`. New local activity uses the Supabase user ID. The same browser must hold the records for staff to see them. These records can be read and changed by anyone with browser storage access, even after sign-out. Use fictional details only.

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
