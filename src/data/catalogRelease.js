import { equipmentItems } from './equipment.js'
import { getPartner } from './partners.js'
import { day } from './dates.js'

// Version 2 adds the 26 demo units without deleting Fatima's fixtures.
export const catalogRelease = {
  version: 2,
  units: equipmentItems.map(item => {
    const partner = getPartner(item.partnerId)
    const specialist = ['Hospital beds', 'Patient lifts'].includes(item.category)

    return {
      id: item.id,
      name: item.name,
      category: item.category,
      condition: item.condition,
      partnerId: item.partnerId,
      city: partner?.city || '',
      model: '',
      size: '',
      accessories: '',
      photo: '',
      source: 'stock',
      offerId: null,
      status: item.available ? 'available' : 'hold',
      inspected: true,
      cleaned: true,
      inquiryOnly: specialist,
      availableFrom: day(-100),
      latestReturn: '',
      availabilityNotes: '',
      deliveryNotes: ''
    }
  })
}