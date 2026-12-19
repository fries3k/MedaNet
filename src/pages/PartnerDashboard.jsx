import { useState } from 'react'
import { useAccounts } from '../components/Accounts'
import { Workspace } from '../components/Records'
import Inventory, { AddStock, inventoryStatus } from './dashboard/Inventory'
import Offers from './dashboard/Offers'
import { Loans, Issues, Requests } from './dashboard/Loans'
import { loanStatus } from '../data/availability'

const sections = [
  { key: 'inventory', label: 'Inventory', component: Inventory },
  { key: 'offers', label: 'Offers', component: Offers },
  { key: 'requests', label: 'Requests', component: Requests },
  { key: 'loans', label: 'Loans', component: Loans },
  { key: 'issues', label: 'Issues', component: Issues },
]

function DashboardList({ tab }) {
  const { data } = useAccounts()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const Row = tab.component
  const records = tab.rows.map(row => {
    const unit = data.equipment.find(item => item.id === row.equipmentId)
    const member = data.users.find(user => user.id === row.userId)
    let status = row.status
    if (tab.key === 'inventory') status = inventoryStatus(row, data)
    if (tab.key === 'loans') status = loanStatus(row)
    const keywords = [row.name, row.id, unit?.id, unit?.name, member?.name, row.contact?.name, row.model]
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
      {visible.map(({ row, unit, status }) => <Row key={row.id} row={row} unit={unit} status={status} />)}
    </>
  )
}

export default function PartnerDashboard() {
  const { data, partner } = useAccounts()
  const tabs = sections.map(section => ({
    ...section,
    rows: data[section.key === 'inventory' ? 'equipment' : section.key].filter(row => row.partnerId === partner.id),
  }))
  return (
    <Workspace title={partner.name} subtitle="Partner dashboard" tabs={tabs}>
      {selected => <DashboardList tab={selected} />}
    </Workspace>
  )
}
