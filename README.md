# <img src="public/medanet.svg" width="36" alt=""> MedaNet

**Less searching. More sharing.**

[Live demo](https://meda-net.vercel.app/) · [Browse equipment](https://meda-net.vercel.app/equipment) · [Offer equipment](https://meda-net.vercel.app/offer-equipment)

MedaNet connects families and caregivers in Bosnia and Herzegovina with local organizations that lend medical equipment.

## Why MedaNet?

Imagine needing a wheelchair for just six weeks. Buying one can be expensive. Meanwhile, a family nearby may have one sitting unused.

Through MedaNet, a local partner can receive the wheelchair, inspect and clean it, then arrange pickup and return. Our goal is to help families avoid unnecessary purchases and keep useful equipment in circulation.

> **University prototype:** Use fictional details and sample photos only. Community discussions are public. Sign in with a demo account to try features that change data.

## What you can do

- **Borrow equipment:** Search by name, filter by city or category and see what's available today. Choose pickup and return dates to request a loan.
- **Offer equipment:** Donate an item permanently or lend it temporarily through a local partner.
- **My Activity:** Track requests, loans and contributions, request an extension or report an issue.
- **Community and resources:** Join discussions, read guides and find local lending partners.
- **Lending partners:** Apply through Account Settings. Approved partners use the Partner Dashboard to manage inventory, review offers and requests, and record pickups and returns.

## How a request becomes a reservation

Two people can request the same wheelchair for the same week. Both requests start as **pending**. Only partner approval reserves the wheelchair. A PostgreSQL constraint prevents overlapping reservations for the same physical item.

The [equipment details form](src/pages/EquipmentDetails.tsx) calls `createBorrowRequest` in [lending.ts](src/data/lending.ts). This sends the request to the `lending_action` database function through Supabase.

## Technology

| Area | Tools |
| --- | --- |
| User interface | React, TypeScript, React Router, Tailwind CSS |
| Authentication, database and photos | Supabase Auth, PostgreSQL with Row Level Security, Supabase Storage |
| Development and hosting | Vite, Vercel |

## Run locally

You'll need **Node.js 24**, npm and Git.

```sh
git clone https://github.com/fries3k/MedaNet.git
cd MedaNet
npm ci
```

Copy [`.env.example`](.env.example) to `.env.local` beside `package.json` unless it already exists. Fill in both values from the team or the Supabase Connect panel.

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Vite exposes `VITE_` variables to the browser. Never put passwords or privileged keys in this file. Git ignores `.env.local`.

```sh
npm run dev
```

Open the URL Vite prints. Restart Vite after editing `.env.local`. If PowerShell blocks `npm.ps1`, use `npm.cmd`.

> **Using the team database?** It already includes migrations 001–017. Skip database setup and do not run seeds. Changes you make locally to shared records are visible in the live demo.

## Tests and build

```sh
node --test tests/community.test.cjs tests/lending.test.cjs tests/partner-review.test.cjs
npm run build
npm run preview
```

The offline tests use mocked requests, React rendering and static SQL checks. The build runs `npm run typecheck` and writes to `dist/`. Preview serves that build locally.

## Deployment

On Vercel, set the same two environment variables, use `npm run build` and select `dist` as the output directory. [vercel.json](vercel.json) routes direct page visits to the React app.

## Supabase guides

- [Database setup](supabase/SETUP.md) — For project owners creating a new database from scratch, with optional demo data.
- [Partner applications](supabase/PHASE_8.md) — For administrators reviewing organizations that want to become lending partners.

## Team

**CS412 – Web Application Development · Fall 2026**

[@SenAkdogan](https://github.com/SenAkdogan) · [@fries3k](https://github.com/fries3k) · [@semihaseker](https://github.com/semihaseker)

## Credits

- **Photography:** The Home and About pages feature photos by RDNE Stock project, Eren Li, Gustavo Fring, Mikhail Nilov and Pandaa from [Pexels](https://www.pexels.com/).
- **Illustrations:** [unDraw](https://undraw.co/).
- **Map:** Only the decorative map was AI-generated. It does not show actual pickup locations.
- **Fonts:** DM Sans and Poppins. See the [font licenses](public/font-licenses/).
