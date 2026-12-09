import { Link, NavLink, Route, Routes } from 'react-router'
import Community from './pages/Community.jsx'
import Equipment from './pages/Equipment.jsx'
import EquipmentDetails from './pages/EquipmentDetails.jsx'
import Home from './pages/Home.jsx'
import MyActivity from './pages/MyActivity.jsx'
import OfferEquipment from './pages/OfferEquipment.jsx'
import PartnerDashboard from './pages/PartnerDashboard.jsx'
import Resources from './pages/Resources.jsx'

const navigation = [
  { to: '/', label: 'Home' },
  { to: '/equipment', label: 'Equipment' },
  { to: '/offer-equipment', label: 'Offer Equipment' },
  { to: '/community', label: 'Community' },
  { to: '/resources', label: 'Resources' },
]

export default function App() {
  return (
    <>
      <header>
        <div className="bg-teal-950 text-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 sm:px-6">
            <Link to="/" className="flex items-center gap-2 rounded-md text-lg font-semibold">
              <span
                aria-hidden="true"
                className="grid size-8 place-items-center rounded-md bg-teal-100 text-base font-bold text-teal-950"
              >
                M
              </span>
              MedaNet
            </Link>
            <nav aria-label="Main navigation" className="flex basis-full flex-wrap gap-1 md:basis-auto">
              {navigation.map(({ to, label }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className="rounded-md px-3 py-2 text-sm font-medium hover:bg-white/10 aria-[current=page]:bg-teal-100 aria-[current=page]:text-teal-950"
                >
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
        <div className="border-b border-teal-100 bg-white">
          <p className="mx-auto flex max-w-5xl flex-wrap gap-x-5 gap-y-2 px-4 py-3 text-sm text-teal-800 sm:px-6">
            <Link to="/my-activity" className="underline-offset-4 hover:underline">
              My Activity (preview)
            </Link>
            <Link to="/partner-dashboard" className="underline-offset-4 hover:underline">
              Partner Dashboard (preview)
            </Link>
          </p>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/equipment" element={<Equipment />} />
          <Route path="/equipment/:id" element={<EquipmentDetails />} />
          <Route path="/offer-equipment" element={<OfferEquipment />} />
          <Route path="/community" element={<Community />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/my-activity" element={<MyActivity />} />
          <Route path="/partner-dashboard" element={<PartnerDashboard />} />
        </Routes>
      </main>
    </>
  )
}
