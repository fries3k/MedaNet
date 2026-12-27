# MedaNet

[Open the live demo](https://meda-net.vercel.app)

MedaNet is a university project for sharing medical equipment through local lending partners in Bosnia and Herzegovina. Use fictional information and sample photos only. Community discussions are public.

## Features

- Browse equipment by city and category, check availability and request a loan.
- Donate or lend equipment temporarily through **Offer equipment → Make an offer**.
- Track loans, extensions, issues and contributions in **My Activity**.
- Read guides, find local partners and participate in community discussions.
- Apply to become a lending partner. Approved partners manage offers, inventory and loans in the partner dashboard.

The frontend uses React, TypeScript, React Router, Tailwind CSS and Vite. Supabase provides authentication, PostgreSQL and file storage. Vercel hosts the site.

## Run locally

1. Install Node.js 24 with npm. Clone the repository and open a terminal in the folder containing `package.json`.
2. Run `npm ci` to install the locked dependencies.
3. If you do not already have `.env.local`, copy `.env.example` to `.env.local`. Ask the team for the shared project's URL and publishable key, or use the Supabase Connect panel. Fill in both variables.

   ```dotenv
   VITE_SUPABASE_URL=
   VITE_SUPABASE_PUBLISHABLE_KEY=
   ```

4. Run `npm run dev` and open the address Vite prints. Restart Vite after changing environment variables. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

**The shared database is already configured through migration 017.** Do not run migrations or seeds to join the project. Local and deployed clients share records. Sign in with a demo account for actions that change data.

Git ignores `.env.local`. Vite exposes `VITE_` variables to the browser. Never put privileged keys, passwords or Vault secrets in frontend configuration.

## Tests and build
<img src="public/medanet.svg" width="36" alt=""> MedaNet
Less searching. More sharing.

Live demo · Browse equipment · Offer equipment

MedaNet connects families and caregivers in Bosnia and Herzegovina with local organizations that lend medical equipment.
Why MedaNet?
Imagine needing a wheelchair for just six weeks. Buying one can be expensive. Meanwhile, a family nearby may have one sitting unused.

Through MedaNet, a local partner can receive the wheelchair, inspect and clean it, then arrange pickup and return. Our goal is to help families avoid unnecessary purchases and keep useful equipment in circulation.
University prototype: Use fictional details and sample photos only. Community discussions are public. Sign in with a demo account to try features that change data.

What you can do
- Borrow equipment: Search by name, filter by city or category and see what's available today. Choose pickup and return dates to request a loan.
- Offer equipment: Donate an item permanently or lend it temporarily through a local partner.
- My Activity: Track requests, loans and contributions, request an extension or report an issue.
- Community and resources: Join discussions, read guides and find local lending partners.
- Lending partners: Apply through Account Settings. Approved partners use the Partner Dashboard to manage inventory, review offers and requests, and record pickups and returns.
How a request becomes a reservation
Two people can request the same wheelchair for the same week. Both requests start as pending. Only partner approval reserves the wheelchair. A PostgreSQL constraint prevents overlapping reservations for the same physical item.

The [equipment details form](src/pages/EquipmentDetails.tsx) calls createBorrowRequest in [lending.ts](src/data/lending.ts). This sends the request to the lending_action database function through Supabase.
Technology
Area	Tools
User interface	React, TypeScript, React Router, Tailwind CSS
Authentication, database and photos	Supabase Auth, PostgreSQL with Row Level Security, Supabase Storage
Development and hosting	Vite, Vercel
Run locally
You'll need Node.js 24, npm and Git.
git clone https://github.com/fries3k/MedaNet.git
cd MedaNet
npm ci
Copy .env.example to .env.local beside package.json unless it already exists. Fill in both values from the team or the Supabase Connect panel.
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
Vite exposes VITE_ variables to the browser. Never put passwords or privileged keys in this file. Git ignores .env.local.
npm run dev
Open the URL Vite prints. Restart Vite after editing .env.local. If PowerShell blocks npm.ps1, use npm.cmd.

Shared database: The team project is configured through migration 017. Do not run migrations or seeds against it. Local changes to shared records also appear in the live demo.
Tests and build
node --test tests/community.test.cjs tests/lending.test.cjs tests/partner-review.test.cjs
npm run build
npm run preview
The offline tests use mocked requests, React rendering and static SQL checks. The build runs npm run typecheck and writes to dist/. Preview serves that build locally.
Deployment and administration
On Vercel, set the same two environment variables, use npm run build and select dist as the output directory. [vercel.json](vercel.json) routes direct page visits to the React app.

[Set up a separate database](supabase/SETUP.md) · [Review partner applications](supabase/PHASE_8.md)
Team
CS412 – Web Application Development · Fall 2026

@SenAkdogan · @fries3k · @semihaseker
Credits
Home and About photos include work by RDNE Stock project, Eren Li, Gustavo Fring, Mikhail Nilov and Pandaa on Pexels. SVG illustrations are from unDraw. The generated hero image and decorative map are illustrative. The map does not show actual pickup points. DM Sans and Poppins are bundled with their [font licenses](public/font-licenses/).
```sh
node --test tests/community.test.cjs tests/lending.test.cjs tests/partner-review.test.cjs
npm run build
npm run preview
```

The Node tests use mocked requests, React rendering and static SQL checks. They run offline. The build runs `npm run typecheck` and produces `dist/`. Preview serves that build locally.

## Deployment and administration

For Vercel, set the same two environment variables before building. Use `npm run build` and output directory `dist`. [vercel.json](vercel.json) routes deep links to the React app.

See [database setup and verification](supabase/SETUP.md) for a new project and [partner reviews](supabase/PHASE_8.md) for manual approval instructions.

## Credits

Photos in the Home and About sections include work from [Pexels](https://www.pexels.com/) by RDNE Stock project, Eren Li, Gustavo Fring, Mikhail Nilov and Pandaa. SVG illustrations are from [unDraw](https://undraw.co/). The generated hero and decorative map are illustrative. The map does not show actual pickup points. DM Sans and Poppins are bundled with their [font licenses](public/font-licenses/).
