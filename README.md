# MedaNet

MedaNet helps families and caregivers in Bosnia and Herzegovina borrow medical equipment through local organizations. This React project includes a public homepage and the page layouts for future lending workflows.

## Run locally

Use Node.js 24 and npm. From the project root, run `npm install`, then `npm run dev`. Open the local address printed by Vite. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

Use `npm run build` to create the production files in `dist/` and `npm run preview` to serve that build. The project currently has no lint script.

## Where to edit

| File or folder | Purpose |
| --- | --- |
| `src/App.jsx` | Route list, shared header and footer, document titles, and cross-page anchors |
| `src/navigation.js` | Public navigation and shared borrow, offer, and partner destinations |
| `src/components/` | Header, footer, brand, icons, page sections, and link-based tabs |
| `src/pages/Home.jsx` | Homepage reading order, mission, contributions, and invitation for organizations |
| `src/pages/home/` | Hero, borrowing steps, and location banner |
| `src/pages/` | Secondary page layouts grouped by product area |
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
| About | `/about#our-mission`, `/about#become-a-lending-partner`, `/about#contact` |
| Account | `/sign-in`, `/register`, `/account/settings`, `/account/activity` |
| Partner staff | `/partner/dashboard` |
| Policies | `/terms`, `/privacy` |

The short paths `/borrow` and `/offer` redirect to the existing catalog and offer URLs. The earlier activity and dashboard URLs also redirect. Activity and dashboard sections use the `tab` query parameter, so a selected section survives refresh and can be bookmarked.

The pages currently have no account or organization data. When implementing those records, pass the real partner ID to `PartnerLink` to open its public profile. Without a selected organization it links to the directory.

## Images, map, and credits

The homepage artwork was generated for this implementation using the built-in image generation tool. It is illustrative and does not depict actual MedaNet members or partner locations.

| Local asset in `src/assets/` | Art direction |
| --- | --- |
| `homecoming.webp` | Warm editorial scene of a wheelchair user talking with a family member in a courtyard, with both people on the right |
| `find-an-item.webp`, `request-dates.webp`, `pickup-return.webp` | A coordinated screen-print sequence showing a catalog, calendar, and walker ready for pickup |
| `mission.webp`, `contribute.webp` | Two community interactions in forest ink on sage and petal backgrounds |
| `location-map.webp` | Temporary decorative street map inspired by a river valley, without labels or markers |

To change the map, replace **`src/assets/location-map.webp`** or change the image import in **`src/pages/home/LocationBanner.jsx`**. The white overlay, heading, pin, and catalog link are rendered separately. If a replacement map or illustration requires attribution, put its visible credit in the banner or shared footer.

Source Sans 3 and Source Serif 4 are served locally. The SIL Open Font License files are included in `public/font-licenses/` and copied into the production build.
