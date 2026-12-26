import type { Equipment, EquipmentForm } from '../../types/equipment'
import type { LendingRecords } from '../../types/lending'
import { useLending } from '../../components/Lending'
import { textField, type FormField, type FormValues } from '../../components/AccountForm'
import { Action, ItemDetails, Record } from '../../components/Records'
import { useAccounts } from '../../components/Accounts'
import { hasCommitment, hasIssue } from '../../data/availability'
import { addEquipment, updateEquipment } from '../../data/lending'
import { uploadCatalogCopy } from '../../data/catalogPhotos'
import { displayDay } from '../../data/dates'

const itemFields: FormField[] = [
  ['name', 'Item name'], ['category', 'Category'], ['model', 'Model', 'text', true],
  ['size', 'Size', 'text', true], ['condition', 'Condition'], ['accessories', 'Accessories', 'text', true],
  ['availabilityNotes', 'Availability notes', 'text', true], ['deliveryNotes', 'Delivery notes', 'text', true],
  ['inquiryOnly', 'Specialist equipment · inquiries only', 'checkbox', true],
]

function stockFields(values: FormValues): Omit<EquipmentForm, 'photo'> {
  return {
    name: textField(values, 'name'), category: textField(values, 'category'),
    model: textField(values, 'model'), size: textField(values, 'size'),
    condition: textField(values, 'condition'), accessories: textField(values, 'accessories'),
    availabilityNotes: textField(values, 'availabilityNotes'), deliveryNotes: textField(values, 'deliveryNotes'),
    inquiryOnly: values.inquiryOnly === true,
  }
}

export function AddStock() {
  return <Action primary label="Add equipment" fields={[...itemFields, ['photo', 'Photo (optional, 200 KB)', 'file', true]]}
    save={values => addEquipment({ ...stockFields(values), photo: textField(values, 'photo') })} success="Unit added. Inspect and clean it before publication." />
}

export function inventoryStatus(item: Equipment, data: LendingRecords) {
  if (item.status === 'archived') return 'archived'
  if (item.recalled) return 'recall requested'
  if (item.status !== 'available') return item.status
  if (item.latestReturn && item.latestReturn < data.today) return 'collection due'
  if (hasIssue(data, item)) return 'hold'
  if (item.inquiryOnly) return 'inquiry only'
  if (data.loans.some(l => l.equipmentId === item.id && l.status === 'active')) return 'on loan'
  if (data.loans.some(l => l.equipmentId === item.id && l.status === 'reserved' &&
    l.pickupDate <= data.today && data.today <= l.returnDate)) return 'reserved'
  if (item.availableFrom > data.today) return 'unavailable today'
  return 'available'
}

export default function Inventory({ row: item, status }: { row: Equipment, status: string }) {
  const { data } = useLending()
  const { partner } = useAccounts()
  const busy = hasCommitment(data, item)
  const issue = hasIssue(data, item)
  const canArchiveOrRestore = item.partnerId === partner?.id && item.source !== 'temporary' &&
    !item.recalled && !busy && !issue
  const out = data.loans.some(l => l.equipmentId === item.id && l.status === 'active')
  const canPrepare = !out && !issue && !item.recalled && item.status !== 'available'
  const linkedOffer = data.offers.find(offer => offer.id === item.offerId)

  return (
    <Record title={item.name} status={status} reference={item.id}>
      <p>{item.source === 'stock' ? 'Partner stock' : item.source === 'temporary' ? 'Temporary owner loan' : 'Donation'} · {item.condition} · {partner?.city ?? item.city}</p>
      <p>{item.inspected ? 'Inspected' : 'Inspection required'} · {item.cleaned ? 'Cleaned' : 'Cleaning required'}</p>
      {item.inspectionNotes && <p>Inspection: {item.inspectionNotes}</p>}
      {item.holdReason && <p>{item.holdReason}</p>}
      {linkedOffer && <p>Reported faults: {linkedOffer.faults || 'None'} · Missing parts: {linkedOffer.missingParts || 'None'}</p>}
      {item.latestReturn && <p>Last permitted borrower return: {displayDay(item.latestReturn)}</p>}
      {item.availabilityNotes && <p>Availability: {item.availabilityNotes}</p>}
      {item.deliveryNotes && <p>Delivery: {item.deliveryNotes}</p>}
      {issue && <p>Resolve open issues before clearing this unit.</p>}
      {item.recalled && <p>New reservations paused. Coordinate collection in Offers.</p>}
      <ItemDetails item={item} offerPhoto={linkedOffer?.photo} />
      {item.status === 'archived' && canArchiveOrRestore && <div className="record-actions">
        <Action label="Restore unit" save={() => updateEquipment(item.id, 'restore')}
          success="Unit restored. Inspect and clean it before publication." />
      </div>}
      {item.status !== 'archived' && <div className="record-actions">
        <Action label="Edit details" fields={[...itemFields, ['photo', 'Replace public photo (optional, 200 KB)', 'file', true]]}
          initial={{ ...item, photo: '' }} save={async values => {
            const photo = textField(values, 'photo')
            const replacement = photo ? await uploadCatalogCopy(await (await fetch(photo)).blob(), 'partner') : undefined
            await updateEquipment(item.id, 'edit', { ...stockFields(values), replacement })
          }} />
        {canPrepare && !item.inspected && <Action primary label="Inspect" fields={[['notes', 'Inspection findings']]} save={values => updateEquipment(item.id, 'inspect', { notes: textField(values, 'notes') })} />}
        {canPrepare && item.inspected && !item.cleaned && <Action primary label="Mark cleaned" save={() => updateEquipment(item.id, 'clean')} />}
        {canPrepare && item.inspected && item.cleaned && <Action primary label="Publish" save={() => updateEquipment(item.id, 'publish')} />}
        {item.status !== 'hold' && <Action label="Hold for repair" fields={[['reason', 'Reason for hold']]} save={values => updateEquipment(item.id, 'hold', { reason: textField(values, 'reason') })} />}
        {canArchiveOrRestore && <Action label="Archive unit" save={() => updateEquipment(item.id, 'archive')} />}
      </div>}
    </Record>
  )
}
