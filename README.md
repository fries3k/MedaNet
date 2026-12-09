# MedaNet

MedaNet is a web app that connects people with unused medical equipment to families and caregivers in Bosnia and Herzegovina through local lending partners.

## Run locally

With Node.js 24 and npm installed, run these commands from the repository root.

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Press **Ctrl+C** in the same terminal to stop the server.

If Windows PowerShell blocks `npm.ps1`, use `npm.cmd install` and `npm.cmd run dev`.

To preview a production build, run `npm run build` followed by `npm run preview`.

## Pages

| Page | URL |
| --- | --- |
| Home | `/` |
| Equipment | `/equipment` |
| Equipment Details | `/equipment/:id` (try `/equipment/example`) |
| Offer Equipment | `/offer-equipment` |
| Community | `/community` |
| Resources | `/resources` |
| My Activity (preview) | `/my-activity` |
| Partner Dashboard (preview) | `/partner-dashboard` |

## Folder structure

```text
.
|-- .gitignore
|-- README.md
|-- index.html
|-- package.json
|-- package-lock.json
|-- vite.config.js
`-- src/
    |-- main.jsx
    |-- App.jsx
    |-- styles.css
    `-- pages/
        |-- Community.jsx
        |-- Equipment.jsx
        |-- EquipmentDetails.jsx
        |-- Home.jsx
        |-- MyActivity.jsx
        |-- OfferEquipment.jsx
        |-- PartnerDashboard.jsx
        `-- Resources.jsx
```

Edit the matching file in `src/pages/` to work on a page. Shared navigation and routes live in `src/App.jsx`.
