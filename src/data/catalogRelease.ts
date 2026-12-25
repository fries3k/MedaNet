import type { CatalogRelease } from '../types/equipment'
import { equipmentItems } from './equipment'
import { getPartner } from './partners'
import { day } from './dates'

// Version 2 adds the 26 demo units without deleting Fatima's fixtures.
export const catalogRelease: CatalogRelease = {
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