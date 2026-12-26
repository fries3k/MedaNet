import type { Offer } from '../../types/lending'
import type { OfferAction } from '../../data/offers'
import { textField, type FormField, type FormValues } from '../../components/AccountForm'
import { Action, ContactLine, OfferDetails, Record } from '../../components/Records'
import { useLending } from '../../components/Lending'
import { hasCommitment, hasIssue } from '../../data/availability'
import { updateCollection } from '../../data/lending'
import { updateOffer } from '../../data/offers'
import { day } from '../../data/dates'

export default function Offers({ row: offer }: { row: Offer }) {
  const { data } = useLending()
  const unit = data.equipment.find(item => item.id === offer.equipmentId && item.offerId === offer.id)
  const temporary = offer.type === 'temporary'
  const change = (action: OfferAction) => (values: FormValues) => updateOffer(offer.id, action, {
    instructions: textField(values, 'instructions'), reason: textField(values, 'reason'),
    terms: values.terms === true,
    ownerDeadline: textField(values, 'ownerDeadline'), latestReturn: textField(values, 'latestReturn'),
    collectionPlan: textField(values, 'collectionPlan'),
  })
  const handover: FormField[] = temporary ? [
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
              save={values => updateCollection(offer.id, 'collect', textField(values, 'notes'))}
              success="Collection recorded and unit archived." />
      )}
    </Record>
  )
}
