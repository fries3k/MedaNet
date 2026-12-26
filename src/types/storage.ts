import type { Partner, PartnershipApplication, User } from './accounts'
import type { Equipment } from './equipment'
import type { BorrowingRequest, Issue, Loan, Offer } from './lending'

export type AppData = {
  version: 1
  catalogVersion?: number
  users: Pick<User, 'id' | 'name'>[]
  organizations: Record<string, Partner>
  // Preserve old v1 saves. Account settings read only the Supabase history.
  applications: PartnershipApplication[]
  equipment: Equipment[]
  requests: BorrowingRequest[]
  offers: Offer[]
  loans: Loan[]
  issues: Issue[]
}
