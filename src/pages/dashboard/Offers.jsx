import { Action, ContactLine, OfferDetails, Record } from '../../components/Records'
import { useAccounts } from '../../components/Accounts'
import { hasCommitment, hasIssue } from '../../data/availability'
import { updateOffer } from '../../data/lending'
import { day } from '../../data/dates'

export default function Offers({ row: offer }) {
  const { data } = useAccounts()
  const unit = data.equipment.find(item => item.id === offer.equipmentId)
  const temporary = offer.type === 'temporary'
  const change = action => values => updateOffer(offer.id, action, values)
  const handover = temporary ? [
    ['ownerDeadline', 'Agreed owner deadline', 'date'],
    ['latestReturn', 'Last borrower return (allow a day for inspection)', 'date'],
    ['collectionPlan', 'Owner collection plan'],
  ] : []
  handover.push(['terms', temporary ? 'Handover complete and temporary terms agreed' : 'Handover complete and donation ownership transferred', 'checkbox'])

  return (
    <Record title={offer.name} status={offer.status} reference={offer.equipmentId || 'Equipment offer'}>
      <ContactLine contact={offer.contact} />
      <OfferDetails offer={offer} />
      {offer.status === 'pending' && <div className="record-actions">
        <Action primary label="Accept for inspection" fields={[['instructions', 'Where and when to bring the item', 'textarea']]} save={change('accept')} />
        <Action label="Decline" fields={[['reason', 'Reason']]} save={change('decline')} />
        <Action label="Refer to specialist" fields={[['reason', 'Referral details']]} save={change('refer')} />
      </div>}
      {offer.status === 'accepted' &&
        <Action primary label="Confirm handover" fields={handover} save={change('handover')}
          initial={{ ...offer, latestReturn: temporary ? day(-1, offer.ownerDeadline) : '' }}
          success="Handover recorded. The unit is ready for inspection in Inventory." />}
      {temporary && unit && offer.status !== 'collected' && (
        hasCommitment(data, unit) || hasIssue(data, unit)
          ? <p>Contact the owner to agree a collection date. Arrange an alternative or agreed return for existing loans and resolve issues before collection.</p>
          : <Action label="Record owner collection" fields={[['notes', 'Agreed arrangements and collection details', 'textarea']]}
              save={change('collect')} success="Collection recorded and unit archived." />
      )}
    </Record>
  )
}
