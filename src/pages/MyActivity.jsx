import TabLayout from '../components/TabLayout'

const tabs = [['borrowing', 'Borrowing'], ['contributions', 'My contributions']]

export default function MyActivity() {
  return <TabLayout title="My activity" tabs={tabs} />
}
