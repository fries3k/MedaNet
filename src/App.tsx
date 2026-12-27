import { useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router'
import { LendingProvider } from './components/Lending'
import SiteHeader from './components/SiteHeader'
import SiteFooter from './components/SiteFooter'
import PageLayout, { focusSection } from './components/PageLayout'
import Home from './pages/Home'
import Equipment from './pages/Equipment'
import EquipmentDetails from './pages/EquipmentDetails'
import OfferEquipment, { MakeOffer } from './pages/OfferEquipment'
import About from './pages/About'
import Contact from './pages/Contact'
import Community, { DiscussionThread } from './pages/Community'
import Resources, { FAQ, Guides } from './pages/Resources'
import { BorrowingGuide, LoanTerms, Privacy } from './pages/Policies'
import Partners, { PartnerProfile } from './pages/Partners'
import { AccountEntry, AccountSettings } from './pages/Account'
import MyActivity from './pages/MyActivity'
import PartnerDashboard from './pages/PartnerDashboard'
import { catalog, makeOffer, offer } from './navigation'
import { RequireAccount, useAccounts } from './components/Accounts'

export default function App() {
  const location = useLocation()
  const { user, loading } = useAccounts()
  const waitingForAccount = loading && /^\/(account\/|partner\/dashboard|sign-in|register)/.test(location.pathname)

  useEffect(() => {
    if (waitingForAccount) return
    const heading = document.querySelector('main h1')
    document.title = location.pathname === '/' ? 'MedaNet | Community equipment lending' : `${heading?.textContent ?? 'Page'} | MedaNet`
    if (!focusSection(location.hash.slice(1))) window.scrollTo(0, 0)
  }, [location.pathname, location.hash, waitingForAccount])

  return (
    <>
      <SiteHeader key={location.pathname} />
      <main id="main-content" tabIndex={-1}>
        <Routes key={user?.id ?? 'visitor'}>
          <Route path="/" element={<Home />} />
          <Route path={catalog} element={<Equipment />} />
          <Route path="/borrow" element={<Navigate to={catalog} replace />} />
          <Route path="/borrow/how-it-works" element={<BorrowingGuide />} />
          <Route path="/equipment/:id" element={<EquipmentDetails />} />
          <Route path={offer} element={<OfferEquipment />} />
          <Route path={makeOffer} element={<MakeOffer />} />
          <Route path="/offer" element={<Navigate to={offer} replace />} />
          <Route path="/community" element={<Community />} />
          <Route path="/community/:id" element={<DiscussionThread />} />
          <Route path="/resources" element={<Resources />} />
          <Route path="/resources/faq" element={<FAQ />} />
          <Route path="/resources/guides" element={<Guides />} />
          <Route path="/partners" element={<Partners />} />
          <Route path="/partners/:id" element={<PartnerProfile />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/terms" element={<LoanTerms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/sign-in" element={<AccountEntry />} />
          <Route path="/register" element={<AccountEntry key="register" register />} />
          <Route path="/account/settings" element={<RequireAccount><AccountSettings /></RequireAccount>} />
          <Route path="/account/activity" element={<RequireAccount><LendingProvider><MyActivity /></LendingProvider></RequireAccount>} />
          <Route path="/partner/dashboard" element={<RequireAccount staff><LendingProvider staff><PartnerDashboard /></LendingProvider></RequireAccount>} />
          <Route path="/my-activity" element={<Navigate to="/account/activity" replace />} />
          <Route path="/partner-dashboard" element={<Navigate to="/partner/dashboard" replace />} />
          <Route path="*" element={<PageLayout title="Page not found"><Link className="text-link" to="/">Back to Home</Link></PageLayout>} />
        </Routes>
      </main>
      <SiteFooter />
    </>
  )
}
