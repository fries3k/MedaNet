// Reuse these destinations wherever the same action appears on the site.
export const catalog = '/equipment'
export const offer = '/offer-equipment'
export const makeOffer = offer + '/make-an-offer'
export const partnerSection = '/about#become-a-lending-partner'

export type PublicPage = {
  to: string
  label: string
  links?: [to: string, text: string][]
}

export const publicPages: PublicPage[] = [
  { to: '/', label: 'Home' },
  {
    to: catalog, label: 'Borrow equipment',
    links: [
      [catalog, 'Browse equipment'],
      ['/borrow/how-it-works', 'Borrowing guide'],
    ],
  },
  {
    to: offer, label: 'Offer equipment',
    links: [
      [offer + '#how-it-works', 'How it works'],
      [offer + '#accepted-equipment', 'Accepted equipment'],
      [makeOffer, 'Make an offer'],
    ],
  },
  { to: '/community', label: 'Community' },
  {
    to: '/resources', label: 'Resources',
    links: [
      ['/resources/faq', 'FAQ'],
      ['/resources/guides', 'Helpful guides'],
      ['/partners', 'Partner directory'],
    ],
  },
  {
    to: '/about', label: 'About',
    links: [
      ['/about#our-mission', 'Our mission'],
      ['/account/settings#partner-application', 'Become a lending partner'],
      ['/contact', 'Contact'],
    ],
  },
]
