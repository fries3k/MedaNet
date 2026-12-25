import type { Contact, User } from '../types/accounts'
import type { Equipment, EquipmentForm, ItemDetails } from '../types/equipment'
import type { BorrowingRequest, BorrowRequestForm, Offer, OfferForm } from '../types/lending'
import type { AppData } from '../types/storage'
import { check, updateData, getPartners, findById } from './store'
import { day, validDay } from './dates'
import { checkDates, hasCommitment, hasIssue } from './availability'

export type EquipmentAction = 'edit' | 'hold' | 'archive' | 'inspect' | 'clean' | 'publish'
export type RequestAction = 'cancel' | 'approve' | 'decline'
export type OfferAction = 'withdraw' | 'recall' | 'collect' | 'handover' | 'accept' | 'decline' | 'refer'
export type LoanAction = 'extend' | 'pickup' | 'approve extension' | 'decline extension' | 'return' | 'archive'

type EquipmentChanges = Partial<EquipmentForm> & { reason?: string, notes?: string }
type OfferChanges = {
  notes?: string
  terms?: boolean
  ownerDeadline?: string
  latestReturn?: string
  collectionPlan?: string
  instructions?: string
  reason?: string
}
type LoanChanges = {
  date?: string
  reason?: string
  condition?: string
  accessories?: string
  decision?: string
  differences?: string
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

function specialist(item: ItemDetails) {
  return /hospital[ -]?beds?|patient[ -]?lifts?/i.test(item.name + ' ' + item.category)
}

function newUnit(data: AppData, partnerId: string, values: EquipmentForm, offer?: Offer): Equipment {
  const partner = findById(getPartners(data), partnerId)
  const item = itemFields(values)
  const unit: Equipment = {
    ...item, id: 'U-' + crypto.randomUUID(), partnerId: partner.id, city: partner.city,
    status: 'inspection', inspected: false, cleaned: false, inquiryOnly: specialist(item) || !!values.inquiryOnly,
    source: offer?.type || 'stock', offerId: offer?.id || null,
    availableFrom: offer?.type === 'temporary' ? offer.availableFrom || day() : day(),
    latestReturn: offer?.type === 'temporary' ? offer.latestReturn || '' : '',
    availabilityNotes: values.availabilityNotes || '', deliveryNotes: values.deliveryNotes || '',
  }
  data.equipment.unshift(unit)
  return unit
}

export function addEquipment(values: EquipmentForm) {
  return updateData((data, user) => {
    check(user.partnerId, 'Partner access is required.')
    return newUnit(data, user.partnerId, values)
  })
}

function hold(unit: Equipment, reason: string) {
  Object.assign(unit, { status: 'hold', holdReason: reason, inspected: false, cleaned: false })
}

export function updateEquipment(id: string, action: EquipmentAction, values: EquipmentChanges = {}) {
  updateData((data, user) => {
    const unit = findById(data.equipment, id)
    staff(user, unit)
    check(unit.status !== 'archived', 'This unit is archived.')
    const busy = hasCommitment(data, unit)
    if (action === 'edit') {
      const item = itemFields({ ...unit, ...values })
      const inquiryOnly = specialist(item) || (values.inquiryOnly ?? unit.inquiryOnly)
      check(!busy || !inquiryOnly, 'Honor the existing reservations before changing availability.')
      if (item.condition !== unit.condition || item.accessories !== unit.accessories) {
        check(!busy, 'Record condition changes at return or report an issue.')
        hold(unit, 'Details changed. Inspect again before publication.')
      }
      Object.assign(unit, item, {
        inquiryOnly, availabilityNotes: values.availabilityNotes ?? unit.availabilityNotes,
        deliveryNotes: values.deliveryNotes ?? unit.deliveryNotes,
      })
    } else if (action === 'hold') {
      hold(unit, required(values.reason, 'a hold reason'))
    } else if (action === 'archive') {
      check(!busy && !hasIssue(data, unit) && unit.source !== 'temporary',
        'Resolve open issues, finish commitments and return temporary items to the owner first.')
      unit.status = 'archived'
    } else {
      check(!unit.recalled && !hasIssue(data, unit), 'Resolve outstanding issues or arrange owner collection first.')
      check(!data.loans.some(l => l.equipmentId === id && l.status === 'active'), 'This unit is still on loan.')
      if (action === 'inspect') {
        unit.inspected = true
        unit.inspectionDate = day()
        unit.inspectionNotes = required(values.notes, 'inspection findings')
      } else if (action === 'clean') {
        check(unit.inspected, 'Inspect the unit first.')
        unit.cleaned = true
        unit.cleanedDate = day()
      } else {
        check(action === 'publish' && unit.inspected && unit.cleaned, 'Inspection and cleaning are required.')
        check(!unit.latestReturn || unit.latestReturn >= day(), 'The owner’s lending window has ended.')
        unit.status = 'available'
        unit.holdReason = ''
      }
    }
  })
}

export function createBorrowRequest({ equipmentId, pickupDate, returnDate, terms, contact }: BorrowRequestForm) {
  return updateData((data, user) => {
    const unit = findById(data.equipment, equipmentId)
    check(terms === true, 'Accept the loan terms.')
    check(pickupDate >= day(), 'Choose today or a future date.')
    checkDates(data, unit, pickupDate, returnDate)
    check(!data.requests.some(r => r.userId === user.id && r.equipmentId === unit.id &&
      r.status === 'pending' && r.pickupDate === pickupDate && r.returnDate === returnDate), 'Request already pending.')
    const request: BorrowingRequest = {
      id: crypto.randomUUID(), userId: user.id, equipmentId: unit.id, partnerId: unit.partnerId,
      pickupDate, returnDate, terms, contact: contactFor(user, contact), status: 'pending', created: day(),
    }
    data.requests.unshift(request)
    return request
  })
}

export function decideRequest(id: string, action: RequestAction, values: { reason?: string } = {}) {
  updateData((data, user) => {
    const request = findById(data.requests, id)
    check(request.status === 'pending', 'This request was already handled.')
    if (action === 'cancel') {
      owner(user, request)
      request.status = 'canceled'
    } else {
      staff(user, request)
      if (action === 'decline') {
        request.reason = required(values.reason, 'a reason and alternatives')
        request.status = 'declined'
      } else {
        const { userId, partnerId, equipmentId, pickupDate, returnDate } = request
        const unit = findById(data.equipment, equipmentId)
        staff(user, unit)
        check(action === 'approve' && !data.loans.some(l => l.requestId === id), 'Already reserved.')
        check(request.terms === true, 'The borrower must accept the terms first.')
        check(returnDate >= day(), 'These dates have passed.')
        checkDates(data, unit, pickupDate, returnDate)
        data.loans.unshift({
          id: crypto.randomUUID(), requestId: id, userId, partnerId, equipmentId,
          pickupDate, returnDate, status: 'reserved', extensions: [],
        })
        request.status = 'approved'
      }
    }
    request.decided = day()
  })
}

export function createOffer(values: OfferForm): Offer {
  return updateData((data, user) => {
    const partner = findById(getPartners(data), values.partnerId)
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
    check(!data.offers.some(o => o.status === 'pending' && o.userId === user.id && o.partnerId === partner.id &&
      o.name === item.name && o.model === item.model && o.type === values.type), 'This offer is already pending.')
    data.offers.unshift(offer)
    return offer
  })
}

export function updateOffer(id: string, action: OfferAction, values: OfferChanges = {}) {
  updateData((data, user) => {
    const offer = findById(data.offers, id)
    const temporary = offer.type === 'temporary'
    const unit = data.equipment.find(item => item.offerId === id)
    if (action === 'withdraw') {
      owner(user, offer)
      check(['pending', 'accepted'].includes(offer.status), 'This offer can no longer be withdrawn.')
      offer.status = 'withdrawn'
    } else if (action === 'recall') {
      owner(user, offer)
      check(temporary && unit && offer.status === 'received', 'Collection has already been requested or is unavailable.')
      offer.status = 'recall requested'
      offer.recallDate = day()
      unit.recalled = true
    } else {
      staff(user, offer)
      if (action === 'collect') {
        check(temporary && unit && ['received', 'recall requested'].includes(offer.status), 'No collection is due.')
        check(!hasCommitment(data, unit) && !hasIssue(data, unit), 'Complete existing commitments and resolve issues first.')
        offer.collectionNotes = required(values.notes, 'how collection was agreed and completed')
        offer.collectionDate = day()
        offer.status = 'collected'
        unit.status = 'archived'
      } else if (action === 'handover') {
        check(offer.status === 'accepted' && !unit && values.terms === true, 'Confirm handover and terms once.')
        if (temporary) {
          const { ownerDeadline, latestReturn, collectionPlan } = values
          check(validDay(ownerDeadline) && validDay(latestReturn) && latestReturn < ownerDeadline &&
            latestReturn >= day() && latestReturn >= offer.availableFrom && ownerDeadline <= offer.ownerDeadline,
          'Allow at least one day for inspection before the agreed owner deadline.')
          Object.assign(offer, { ownerDeadline, latestReturn, collectionPlan: required(collectionPlan, 'a collection plan') })
        }
        const created = newUnit(data, user.partnerId, offer, offer)
        Object.assign(offer, { equipmentId: created.id, terms: true, handoverDate: day(), status: 'received' })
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

export function updateLoan(id: string, action: LoanAction, values: LoanChanges = {}) {
  updateData((data, user) => {
    const loan = findById(data.loans, id)
    const unit = findById(data.equipment, loan.equipmentId)
    const pending = loan.extensions.find(e => e.status === 'pending')
    if (action === 'extend') {
      owner(user, loan)
      check(loan.status === 'active' && !pending && !unit.recalled, 'An extension is unavailable.')
      check(validDay(values.date) && values.date > loan.returnDate && values.date > day(), 'Choose a later return date.')
      check(!unit.latestReturn || values.date <= unit.latestReturn, 'This exceeds the owner’s deadline.')
      loan.extensions.push({ date: values.date, reason: required(values.reason, 'an extension reason'), status: 'pending', created: day() })
      return
    }
    staff(user, loan)
    if (action === 'pickup') {
      check(loan.status === 'reserved' && day() >= loan.pickupDate && day() <= loan.returnDate, 'Pickup must be within the reserved dates.')
      check(unit.status === 'available' && !hasIssue(data, unit) &&
        !data.loans.some(l => l.equipmentId === unit.id && l.status === 'active'), 'This unit is on hold or still out.')
      loan.pickup = { date: day(), condition: required(values.condition, 'the condition'), accessories: required(values.accessories, 'the accessories') }
      loan.status = 'active'
    } else if (action === 'approve extension' || action === 'decline extension') {
      check(loan.status === 'active' && pending, 'No pending extension.')
      const approve = action === 'approve extension'
      pending.decision = required(values.decision, 'a decision reason')
      if (approve) {
        check(pending.date > day(), 'The proposed date has passed.')
        checkDates(data, unit, loan.pickupDate, pending.date, loan.id)
        loan.returnDate = pending.date
      }
      pending.status = approve ? 'approved' : 'declined'
      pending.decided = day()
    } else if (action === 'return') {
      check(loan.status === 'active', 'Only active loans can be returned.')
      const condition = required(values.condition, 'the return condition')
      const accessories = required(values.accessories, 'the returned accessories')
      loan.returned = { date: day(), condition, accessories, differences: required(values.differences, 'differences or “None”') }
      loan.status = 'returned'
      if (pending) pending.status = 'closed on return'
      Object.assign(unit, { condition, accessories })
      hold(unit, 'Returned. Inspect and clean before lending again.')
    } else {
      check(action === 'archive' && loan.status === 'returned' && !loan.archived, 'Only completed loans can be archived.')
      loan.archived = true
    }
  })
}

export function reportIssue(loanId: string, values: { type: string, notes: string, photo?: string }, asStaff = false) {
  updateData((data, user) => {
    const loan = findById(data.loans, loanId)
    if (asStaff) staff(user, loan)
    else owner(user, loan)
    check(asStaff ? !loan.archived : loan.status === 'active', 'This loan is closed.')
    const unit = findById(data.equipment, loan.equipmentId)
    check(unit.status !== 'archived', 'This item is archived.')
    const notes = required(values.notes, 'issue details')
    check(!data.issues.some(i => i.loanId === loanId && i.userId === user.id && i.notes === notes && i.status !== 'resolved'),
      'This issue was already reported.')
    data.issues.unshift({
      id: crypto.randomUUID(), loanId, equipmentId: unit.id, partnerId: loan.partnerId,
      userId: user.id, created: day(), type: required(values.type, 'the issue type'),
      notes, photo: photoData(values.photo), status: 'open',
    })
    hold(unit, 'Issue reported. Resolve and inspect before lending.')
  })
}

export function reviewIssue(id: string, values: { notes: string, status?: 'resolved' }) {
  updateData((data, user) => {
    const issue = findById(data.issues, id)
    staff(user, issue)
    check(issue.status !== 'resolved', 'Already resolved.')
    if (values.status === 'resolved') {
      issue.outcome = required(values.notes, 'the resolution')
      issue.status = 'resolved'
    } else {
      issue.reviewNotes = required(values.notes, 'a review update')
      issue.status = 'in review'
    }
    issue.updated = day()
  })
}

export function rateLoan(loanId: string, values: { rating: string, notes?: string }, asStaff = false) {
  updateData((data, user) => {
    const loan = findById(data.loans, loanId)
    if (asStaff) staff(user, loan)
    else owner(user, loan)
    const by = asStaff ? 'partner' : 'member'
    const rating = Number(values.rating)
    check(loan.status === 'returned' && Number.isInteger(rating) && rating >= 1 && rating <= 5, 'Select a rating from 1 to 5.')
    check(!data.feedback.some(f => f.loanId === loanId && f.by === by), 'Already rated.')
    data.feedback.push({ id: crypto.randomUUID(), loanId, userId: user.id, by, rating, notes: values.notes || '', created: day() })
  })
}
