# MedaNet

MedaNet is a React and TypeScript classroom project for borrowing and contributing equipment through local organizations in Bosnia and Herzegovina. Use fictional test data.

## Run locally with the shared Supabase project

**Colleagues connecting to our existing database should not run migrations or seeds.** The project owner manages database changes once for the whole team. Local development connects to shared records, so submissions and edits affect other users.

1. Install Node.js 24 with npm. Clone or pull the project and open a terminal in the folder containing `package.json`.
2. Run `npm ci` to install the versions in `package-lock.json`. Use `npm.cmd` on Windows if PowerShell blocks `npm.ps1`.
3. If `.env.local` is missing, copy `.env.example` to `.env.local` at the project root. Get the project URL and **publishable** key from the team or the project's Supabase Connect panel. Fill in both values.

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

4. Run `npm run dev` and open the local address printed by Vite. Restart Vite after changing environment variables. Browse anonymously or use your own demo account.

Git ignores `.env.local`. Keep it private. Vite embeds `VITE_` values in the browser build. Never include a secret key, service role key, database password or Vault contents. Supabase Auth persists sessions per browser origin. Discussions and lending records come from Supabase. Old browser data is ignored.

## Verify locally

```sh
npm run typecheck
node --test tests/community.test.cjs tests/lending.test.cjs tests/partner-review.test.cjs
npm run build
npm run preview
```

The Node tests use mocked requests, React rendering and static SQL checks. They do not contact Supabase. Preview serves the built `dist/` locally. On a static host, supply both environment variables before building and rewrite application routes to `/index.html` so refreshed deep links work.

## Where to edit

| File or folder | Purpose |
| --- | --- |
| `src/main.tsx` | Styles, StrictMode, router and account provider |
| `src/App.tsx` | Route list, shared header and footer, document titles, and cross-page anchors |
| `src/navigation.ts` | Public navigation and shared borrow, offer, and partner destinations |
| `src/types/` | Account, equipment, lending, and community types |
| `src/data/` | Supabase queries, account operations, availability and lending rules |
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

## Database setup for the project owner

**Shared project already at 016** — run only [017](supabase/migrations/017_reservation_cleanup.sql) once as `postgres`, then run the [read-only final audit](supabase/tests/final_audit.sql). If 017 is already installed, just use the audit. INFO rows show changing totals. Investigate REVIEW rows before taking action. The audit never removes files.

### New, empty demo project only

Enable the Data API and automatic row security. Disable automatic access to new tables. Keep `medanet_private` outside exposed schemas. Enable email/password registration, disable anonymous sign-ins and use disabled email confirmation only for the classroom demo. Run each [migration](supabase/migrations) in full, in numerical order as `postgres` in the SQL Editor. Stop on error.

| Files | Purpose and prerequisites |
| --- | --- |
| 001–004 | Tables, constraints, signup profile trigger, column grants and row security. |
| Optional demo seeds after 004 | Register seven fresh demo accounts following [the lending seed](supabase/seeds/001_demo_lending.sql). Confirm each UUID, profile name and phone. Substitute UUIDs only in a private SQL Editor copy. Run that copy, then [Community](supabase/seeds/002_community.sql) and [seed verification](supabase/seeds/verification.sql). Never match real accounts by email. |
| 005–008 | Public catalogue, availability, lending, issues and archive/restore. See [Phase 5](supabase/PHASE_5.md). |
| 009–013 | Private offer photos, contributions, consent and catalogue photo preparation. Keep the earlier steps in order. |
| 014 | **First** configure `medanet_url` and `medanet_storage_key` in Vault following [Phase 6](supabase/PHASE_6.md). This migration creates the public photo bucket and scheduled synchronization job. |
| 015 | [Community](supabase/PHASE_7.md) posting, replies and reports. |
| 016 | [Manual partnership reviews](supabase/PHASE_8.md) through the SQL Editor. Refresh after a decision to reload dashboard access. |
| 017 | Missed pickup and recall handling. Run the final audit linked above afterwards. |

### Reservation rules after 017

Pickup remains possible through the reserved return date in Sarajevo. After that day a reservation without pickup appears as **missed pickup** in history and no longer blocks management or collection. The database keeps the original reservation. An active loan remains a commitment even when overdue.

A recall blocks new requests, approvals and extensions. Partners can still inspect, clean and publish a returned unit for an existing reservation inside the agreed lending window. Publication leaves recall in place. Active loans, unresolved issues and remaining reservations still prevent collection.

The original fictional catalogue and lending fixtures now live in the SQL seeds. Historical TypeScript filenames in seed comments document their origin. Catalogue photos are bundled by equipment ID. Private contribution originals and public catalogue copies are separate.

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
