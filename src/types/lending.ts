import type { Contact } from './accounts'
import type { ItemDetails, OfferType } from './equipment'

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
export type OfferForm = Contribution & LendingWindow & { type: OfferType }

type BaseOffer = Contribution & {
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

export type Rating = {
  id: string
  loanId: string
  userId: string
  by: 'member' | 'partner'
  rating: number
  notes: string
  created: string
}
