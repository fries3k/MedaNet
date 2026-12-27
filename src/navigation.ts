import { guides } from './data/guides'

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
    links: [['/borrow/how-it-works', 'How borrowing works']],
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
      ...guides.map(({ id, title }): [string, string] => ['/resources/guides#' + id, title]),
      ['/partners', 'Partner directory'],
    ],
  },
  {
    to: '/about', label: 'About',
    links: [
      ['/about#our-mission', 'Our mission'],
      ['/about#how-medanet-works', 'How MedaNet works'],
      [partnerSection, 'Become a lending partner'],
      ['/contact', 'Contact'],
    ],
  },
]
