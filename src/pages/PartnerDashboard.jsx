import TabLayout from '../components/TabLayout'

const tabs = [
  ['inventory', 'Inventory'], ['offers', 'Offers'], ['requests', 'Requests'],
  ['loans', 'Loans'], ['issues', 'Issues'],
]

export default function PartnerDashboard() {
  return <TabLayout title="Partner dashboard" tabs={tabs} />
}
