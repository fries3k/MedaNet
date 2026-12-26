import type { Contact, User } from '../types/accounts'
import type { ItemDetails } from '../types/equipment'
import type { Offer, OfferForm } from '../types/lending'
import { check, updateOffers, getPartners, findById } from './store'
import { day, validDay } from './dates'

export type OfferAction = 'withdraw' | 'recall' | 'collect' | 'handover' | 'accept' | 'decline' | 'refer'

type OfferChanges = {
  notes?: string
  terms?: boolean
  ownerDeadline?: string
  latestReturn?: string
  collectionPlan?: string
  instructions?: string
  reason?: string
}

function staff(user: User, row: { partnerId: string }): asserts user is User & { partnerId: string } {
  check(user.partnerId && user.partnerId === row.partnerId, 'Only this organization’s staff can do that.')
}

function owner(user: User, row: { userId: string }) {
  check(user.id === row.userId, 'This record belongs to another member.')
}

function required(value: unknown, label: string): string {
  check(typeof value === 'string' && value.trim(), 'Enter ' + label + '.')
  return value.trim()
}

function contactFor(user: User, contact: Contact = user): Contact {
  return {
    name: required(contact.name, 'a contact name'),
    email: required(contact.email, 'a contact email'),
    phone: required(contact.phone, 'a contact phone number'),
  }
}

function photoData(photo?: string) {
  if (!photo) return ''
  check(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo) &&
    photo.split(',')[1].replace(/=+$/, '').length * 3 / 4 < 200 * 1024 + 1,
    'Use a JPG, PNG or WebP photo up to 200 KB.')
  return photo
}

function itemFields(values: ItemDetails): ItemDetails {
  return {
    name: required(values.name, 'an item name'), category: required(values.category, 'a category'),
    condition: required(values.condition, 'the condition'), model: values.model || '', size: values.size || '',
    accessories: values.accessories || '', photo: photoData(values.photo),
  }
}

export function createOffer(values: OfferForm): Offer {
  return updateOffers((offers, user) => {
    const partner = findById(getPartners(), values.partnerId)
    const item = itemFields(values)
    check(['donation', 'temporary'].includes(values.type), 'Choose donation or temporary lending.')
    const base = {
      ...item, id: crypto.randomUUID(), userId: user.id, partnerId: partner.id, type: values.type,
      faults: values.faults || '', missingParts: values.missingParts || '', contact: contactFor(user, values.contact),
      status: 'pending' as const, created: day(),
    }
    let offer: Offer
    if (values.type === 'temporary') {
      const { availableFrom, ownerDeadline, collectionPlan } = values
      check(validDay(availableFrom) && validDay(ownerDeadline) && availableFrom >= day() && ownerDeadline > availableFrom,
        'Choose a valid future lending window.')
      offer = { ...base, type: values.type, availableFrom, ownerDeadline, collectionPlan: required(collectionPlan, 'a collection plan') }
    } else {
      offer = { ...base, type: values.type }
    }
    check(!offers.some(o => o.status === 'pending' && o.userId === user.id && o.partnerId === partner.id &&
      o.name === item.name && o.model === item.model && o.type === values.type), 'This offer is already pending.')
    offers.unshift(offer)
    return offer
  })
}

export function updateOffer(id: string, action: OfferAction, values: OfferChanges = {}) {
  updateOffers((offers, user) => {
    const offer = findById(offers, id)
    const temporary = offer.type === 'temporary'
    if (action === 'withdraw') {
      owner(user, offer)
      check(['pending', 'accepted'].includes(offer.status), 'This offer can no longer be withdrawn.')
      offer.status = 'withdrawn'
    } else if (action === 'recall') {
      owner(user, offer)
      check(temporary && offer.status === 'received', 'Collection has already been requested or is unavailable.')
      offer.status = 'recall requested'
      offer.recallDate = day()
    } else {
      staff(user, offer)
      if (action === 'collect') {
        check(temporary && ['received', 'recall requested'].includes(offer.status), 'No collection is due.')
        check(!offer.equipmentId, 'This older handover needs its inventory link verified first.')
        offer.collectionNotes = required(values.notes, 'how collection was agreed and completed')
        offer.collectionDate = day()
        offer.status = 'collected'
      } else if (action === 'handover') {
        check(offer.status === 'accepted' && !offer.equipmentId && values.terms === true, 'Confirm handover and terms once.')
        if (temporary) {
          const { ownerDeadline, latestReturn, collectionPlan } = values
          check(validDay(ownerDeadline) && validDay(latestReturn) && latestReturn < ownerDeadline &&
            latestReturn >= day() && latestReturn >= offer.availableFrom && ownerDeadline <= offer.ownerDeadline,
          'Allow at least one day for inspection before the agreed owner deadline.')
          Object.assign(offer, { ownerDeadline, latestReturn, collectionPlan: required(collectionPlan, 'a collection plan') })
        }
        // Local handover records a contribution only. Never invent a Supabase unit or owner link.
        Object.assign(offer, { terms: true, handoverDate: day(), status: 'received' })
      } else {
        check(offer.status === 'pending', 'This offer has already been reviewed.')
        if (action === 'accept') {
          offer.instructions = required(values.instructions, 'handover instructions')
          offer.status = 'accepted'
        } else {
          check(['decline', 'refer'].includes(action), 'Unknown decision.')
          offer.reason = required(values.reason, 'a reason or specialist referral')
          offer.status = action === 'decline' ? 'declined' : 'referred'
        }
        offer.decided = day()
      }
    }
  })
}
