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
