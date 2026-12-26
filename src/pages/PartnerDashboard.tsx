import type { Equipment } from '../types/equipment'
import type { ActivityRequest, SharedIssue, Loan, Offer } from '../types/lending'
import { useState } from 'react'
import { useLending } from '../components/Lending'
import { useAccounts } from '../components/Accounts'
import { Workspace } from '../components/Records'
import Inventory, { AddStock, inventoryStatus } from './dashboard/Inventory'
import Offers from './dashboard/Offers'
import { Loans, Issues, Requests } from './dashboard/Loans'
import { loanStatus } from '../data/availability'

type DashboardRow = Equipment | Offer | ActivityRequest | Loan | SharedIssue
type DashboardTab = {
  key: 'inventory' | 'offers' | 'requests' | 'loans' | 'issues'
  label: string
  rows: DashboardRow[]
}

function DashboardList({ tab }: { tab: DashboardTab }) {
  const { data } = useLending()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const records = tab.rows.map(row => {
    const unit = 'equipmentId' in row ? data.equipment.find(item => item.id === row.equipmentId) : undefined
    const member = 'reporterName' in row ? row.reporterName : 'memberName' in row ? row.memberName :
      'requestId' in row ? data.requests.find(request => request.id === row.requestId)?.memberName : ''
    let status: string = row.status
    if ('source' in row) status = inventoryStatus(row, data)
    if ('extensions' in row) status = loanStatus(row, data.today)
    const keywords = [
      'name' in row ? row.name : '', row.id, unit?.id, unit?.name, member,
      'contact' in row ? row.contact.name : '', 'model' in row ? row.model : '',
    ]
    return { row, unit, status, keywords: keywords.join(' ').toLowerCase() }
  })
  const statuses = [...new Set(records.map(item => item.status))]
  const selected = statuses.includes(filter) ? filter : 'all'
  const visible = records.filter(item => (selected === 'all' || item.status === selected) &&
    item.keywords.includes(search.trim().toLowerCase()))

  return (
    <>
      <div className="dashboard-tools">
        <label>Search by name or unit
          <input type="search" value={search} onChange={event => setSearch(event.target.value)} />
        </label>
        <label>Status
          <select value={selected} onChange={event => setFilter(event.target.value)}>
            <option value="all">All statuses</option>
            {statuses.map(status => <option key={status}>{status}</option>)}
          </select>
        </label>
        {tab.key === 'inventory' && <AddStock />}
      </div>
      {visible.length === 0 && <p className="account-empty">{records.length ? 'No matching records. Try another name or status.' : 'No records in this section yet.'}</p>}
      {visible.map(({ row, unit, status }) => {
        if ('source' in row) return <Inventory key={row.id} row={row} status={status} />
        if ('faults' in row) return <Offers key={row.id} row={row} />
        if (!unit) return null
        if ('extensions' in row) return <Loans key={row.id} row={row} unit={unit} status={status} />
        if ('loanId' in row) return <Issues key={row.id} row={row} unit={unit} />
        return <Requests key={row.id} row={row} unit={unit} />
      })}
    </>
  )
}

export default function PartnerDashboard() {
  const { data } = useLending()
  const { partner } = useAccounts()
  if (!partner) return null
  const belongsToPartner = (row: DashboardRow) => row.partnerId === partner.id
  const tabs: DashboardTab[] = [
    { key: 'inventory', label: 'Inventory', rows: data.equipment.filter(belongsToPartner) },
    { key: 'offers', label: 'Offers', rows: data.offers.filter(belongsToPartner) },
    { key: 'requests', label: 'Requests', rows: data.requests.filter(belongsToPartner) },
    { key: 'loans', label: 'Loans', rows: data.loans.filter(belongsToPartner) },
    { key: 'issues', label: 'Issues', rows: data.issues.filter(belongsToPartner) },
  ]
  return (
    <Workspace title={partner.name} subtitle="Partner dashboard" tabs={tabs}>
      {selected => <DashboardList tab={selected} />}
    </Workspace>
  )
}
