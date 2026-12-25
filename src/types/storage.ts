import type { Partner, PartnershipApplication, User } from './accounts'
import type { Equipment } from './equipment'
import type { BorrowingRequest, Issue, Loan, Offer, Rating } from './lending'

export type AppData = {
  version: 1
  catalogVersion?: number
  users: User[]
  organizations: Record<string, Partner>
  applications: PartnershipApplication[]
  equipment: Equipment[]
  requests: BorrowingRequest[]
  offers: Offer[]
  loans: Loan[]
  issues: Issue[]
  feedback: Rating[]
}
