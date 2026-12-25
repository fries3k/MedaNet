# MedaNet

MedaNet is a React and TypeScript classroom prototype for borrowing and offering medical equipment through local organizations in Bosnia and Herzegovina. Accounts, partner inventory, lending records and community posts are stored in the browser. Use fictional test data.

## Run locally

Use Node.js 24 and npm. From the project root, run `npm ci` to install the versions in the lockfile, then `npm run dev`. Open the local address printed by Vite. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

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

The account data uses `medanet.accounts.v1`, the current session uses `medanet.session.v1` and discussions use `medanet-community-posts`. Keep the original fixture IDs because requests and loans reference them. The development-only partnership review module is `/src/data/review.ts`.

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
