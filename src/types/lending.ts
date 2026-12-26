import type { Contact } from './accounts'
import type { Equipment, ItemDetails, OfferType } from './equipment'

export type RequestStatus = 'pending' | 'approved' | 'declined' | 'canceled'

export type BorrowRequestForm = {
  equipmentId: string
  pickupDate: string
  returnDate: string
  contact: Contact
  terms: boolean
}

export type BorrowingRequest = BorrowRequestForm & {
  id: string
  userId: string
  partnerId: string
  status: RequestStatus
  created: string
  reason?: string
  decided?: string
}

export type LoanSnapshot = {
  date: string
  condition: string
  accessories: string
}

export type LoanExtension = {
  id?: string
  date: string
  reason: string
  status: 'pending' | 'approved' | 'declined' | 'closed on return'
  created: string
  decision?: string
  decided?: string
}

export type Loan = {
  id: string
  requestId: string
  userId: string
  partnerId: string
  equipmentId: string
  pickupDate: string
  returnDate: string
  status: 'reserved' | 'active' | 'returned'
  extensions: LoanExtension[]
  pickup?: LoanSnapshot
  returned?: (LoanSnapshot & { differences: string }) | null
  archived?: boolean
}

type Contribution = ItemDetails & {
  partnerId: string
  contact: Contact
  faults: string
  missingParts: string
}

type LendingWindow = {
  availableFrom: string
  ownerDeadline: string
  collectionPlan: string
}

// Form state keeps the temporary fields even when donation is selected.
export type OfferForm = Omit<Contribution, 'photo'> & LendingWindow & { type: OfferType, photo: File | null, sharePhoto: boolean }

type BaseOffer = Contribution & {
  photoEligible?: boolean
  photoConsent?: string
  photoApproved?: boolean
  id: string
  userId: string
  status: 'pending' | 'accepted' | 'declined' | 'referred' | 'withdrawn' | 'received' | 'recall requested' | 'collected'
  created: string
  terms?: boolean
  equipmentId?: string
  instructions?: string
  reason?: string
  decided?: string
  handoverDate?: string
}

export type Donation = BaseOffer & { type: 'donation' }
export type TemporaryOffer = BaseOffer & LendingWindow & {
  type: 'temporary'
  latestReturn?: string
  recallDate?: string
  collectionDate?: string
  collectionNotes?: string
}
export type Offer = Donation | TemporaryOffer

export type Issue = {
  id: string
  loanId: string
  equipmentId: string
  partnerId: string
  userId: string
  type: string
  notes: string
  status: 'open' | 'in review' | 'resolved'
  created: string
  photo?: string
  reviewNotes?: string
  outcome?: string
  updated?: string
}

// The activity view can display past and legacy units without access to
// organization inventory or private preparation notes.
export type ActivityRequest = BorrowingRequest & {
  unitName: string
  recalled: boolean
  memberName?: string
}

export type SharedIssue = Omit<Issue, 'userId'> & { reporterName?: string }

export type LendingRecords = {
  today: string
  requests: ActivityRequest[]
  equipment: Equipment[]
  loans: Loan[]
  issues: SharedIssue[]
  offers: Offer[]
}
