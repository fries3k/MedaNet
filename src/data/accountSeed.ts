import type { Contact, User } from '../types/accounts'
import type { CatalogRelease, Equipment, OfferType } from '../types/equipment'
import type { BorrowingRequest, Issue, Loan, Offer, RequestStatus } from '../types/lending'
import type { AppData } from '../types/storage'
import { partners } from './partners'
import { day } from './dates'

// Replace units with the catalog import and bump the version for each release.
const catalog: CatalogRelease = { version: 1, units: [] }

export function mergeCatalog(data: AppData, release = catalog) {
  if ((data.catalogVersion ?? 0) >= release.version) return false
  for (const unit of release.units) {
    if (!data.equipment.some(saved => String(saved.id) === String(unit.id))) {
      data.equipment.push({ ...unit })
    }
  }
  data.catalogVersion = release.version
  return true
}

// Temporary classroom fixtures. Keep these assignments independent of directory order.
const staff: [string, string, string][] = [
  ['partner1', 'Amra Kovač', 'sarajevo-mobility-hub'],
  ['partner2', 'Mirza Begić', 'mostar-community-care'],
  ['partner3', 'Dina Savić', 'tuzla-care-corner'],
  ['partner4', 'Haris Jurić', 'banja-luka-home-aid'],
  ['partner5', 'Selma Bajrić', 'zenica-neighbourhood-point'],
]
const people: [string, string, string?][] = [['member1', 'Lejla Hadžić'], ['member2', 'Emir Marić'], ...staff]

// The seed is loaded by store.ts, so it cannot depend on store lookups.
function fixture<T extends { id: string }>(rows: T[], id: string): T {
  const row = rows.find(item => item.id === id)
  if (!row) throw new Error('Missing fixture ' + id)
  return row
}

const users: User[] = people.map(([id, name], index) => ({
  id, name, email: id + '@example.test', phone: '+387 60 000 10' + index,
}))

const contact = (id: string): Contact => {
  const { name, phone, email } = fixture(users, id)
  return { name, phone, email }
}

function offer(id: string, userId: string, number: number, name: string, category: string, type: OfferType): Offer {
  const base = {
    id, userId, partnerId: staff[number - 1][2], name, category, type, status: 'pending' as const,
    contact: contact(userId), created: day(-1), condition: 'Good', model: 'Classic',
    size: 'Adult', accessories: 'None', faults: 'None', missingParts: 'None', photo: '',
  }
  if (type === 'donation') return { ...base, type }
  return { ...base, type, availableFrom: day(), ownerDeadline: day(45), collectionPlan: 'Owner collects at reception' }
}

// Only these two pending offers are still browser fixtures. Loading them
// never creates local units, requests, issues or loan history.
export function initialOffers(): Offer[] {
  return [
    offer('O-01', 'member1', 1, 'Walking frame', 'Walkers', 'temporary'),
    offer('O-02', 'member2', 1, 'Travel wheelchair', 'Wheelchairs', 'donation'),
  ]
}

// Original classroom records, retained as a seed reference only.
export function initialData(): AppData {
  const units: [string, number, string, string, string, string, string][] = [
    ['WC-01', 1, 'Folding wheelchair', 'Wheelchairs', 'Standard', 'Good', 'Footrests'],
    ['WA-02', 1, 'Rolling walker', 'Walkers', 'Adjustable', 'Very good', 'Basket'],
    ['CR-03', 1, 'Forearm crutches', 'Crutches', 'Adult', 'Good', 'Wrist straps'],
    ['WA-04', 2, 'Lightweight walker', 'Walkers', 'Small', 'Good', 'Tray'],
    ['SC-05', 2, 'Shower chair', 'Shower chairs', 'Standard', 'Fair', 'Armrests'],
    ['HB-06', 3, 'Adjustable hospital bed', 'Hospital beds', 'Single', 'Good', 'Rails'],
    ['WC-07', 3, 'Transit wheelchair', 'Wheelchairs', 'Wide', 'Excellent', 'Footrests'],
    ['WC-08', 4, 'Manual wheelchair', 'Wheelchairs', 'Narrow', 'Very good', 'Cushion'],
    ['CR-09', 5, 'Adjustable crutches', 'Crutches', 'Adult', 'Good', 'Spare tips'],
    ['WA-10', 5, 'Walking frame', 'Walkers', 'Standard', 'Good', 'Glides'],
  ]
  const equipment: Equipment[] = units.map(([id, number, name, category, size, condition, accessories]) => {
    const partnerId = staff[number - 1][2]
    const partner = fixture(partners, partnerId)
    return {
      id, name, category, size, condition, accessories, partnerId, city: partner.city,
      model: 'Series ' + id.slice(-2), photo: '', source: 'stock', offerId: null,
      inquiryOnly: id === 'HB-06', status: 'available', inspected: true, cleaned: true,
      availableFrom: day(-100), latestReturn: '', availabilityNotes: '', deliveryNotes: '',
    }
  })
  function request(id: string, userId: string, equipmentId: string, start: number, end: number, status: RequestStatus = 'pending'): BorrowingRequest {
    const { partnerId } = fixture(equipment, equipmentId)
    return {
      id, userId, equipmentId, partnerId, pickupDate: day(start), returnDate: day(end),
      contact: contact(userId), terms: true, status, created: day(Math.min(start - 2, 0)), reason: '',
    }
  }
  const requests = [
    request('R-01', 'member1', 'WC-01', 0, 7),
    request('R-02', 'member2', 'WC-01', 4, 10),
    request('R-03', 'member1', 'WA-02', -5, 5, 'approved'),
    request('R-04', 'member1', 'CR-03', -34, -20, 'approved'),
    request('R-05', 'member2', 'WA-04', -14, -1, 'approved'),
    request('R-06', 'member2', 'WC-08', 3, 12),
  ]
  const loans: Loan[] = requests.filter(r => r.status === 'approved').map(r => {
    const { id, userId, partnerId, equipmentId, pickupDate, returnDate } = r
    const { condition, accessories } = fixture(equipment, equipmentId)
    const pickup = { date: pickupDate, condition, accessories }
    return {
      id: 'L-' + id.slice(2), requestId: id, userId, partnerId, equipmentId, pickupDate,
      returnDate, pickup, extensions: [], status: id === 'R-04' ? 'returned' : 'active',
      returned: id === 'R-04' ? { date: returnDate, condition, accessories, differences: 'None' } : null,
    }
  })
  const offers = initialOffers()
  for (const [id, unitId, number, type] of [['O-03','CR-09',5,'temporary'], ['O-04','WC-07',3,'donation']] as const) {
    const unit = fixture(equipment, unitId)
    const record = offer(id, 'member2', number, unit.name, unit.category, type)
    Object.assign(record, { status: 'received', terms: true, created: day(-12), handoverDate: day(-10), equipmentId: unitId })
    Object.assign(unit, { source: type, offerId: id, availableFrom: day(-10) })
    if (record.type === 'temporary') {
      record.availableFrom = day(-10)
      record.latestReturn = day(42)
      unit.latestReturn = record.latestReturn
    }
    offers.push(record)
  }
  const held = fixture(equipment, 'WA-04')
  Object.assign(held, { status: 'hold', inspected: false, cleaned: false })
  const issues: Issue[] = [{
    id: 'I-01', loanId: 'L-05', equipmentId: held.id, partnerId: held.partnerId, userId: 'member2',
    type: 'Missing parts', notes: 'Tray clip is missing.', created: day(-2), status: 'open',
  }]
  return {
    version: 1, users: users.map(({ id, name }) => ({ id, name })),
    organizations: {}, applications: [], equipment, requests, offers, loans, issues,
  }
}
