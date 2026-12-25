export type EquipmentStatus = 'available' | 'inspection' | 'hold' | 'archived'
export type OfferType = 'temporary' | 'donation'

export type ItemDetails = {
  name: string
  category: string
  condition: string
  model: string
  size: string
  accessories: string
  photo: string
}

export type Equipment = ItemDetails & {
  id: string
  partnerId: string
  city: string
  source: 'stock' | OfferType
  offerId: string | null
  status: EquipmentStatus
  inspected: boolean
  cleaned: boolean
  inquiryOnly: boolean
  availableFrom: string
  latestReturn: string
  availabilityNotes: string
  deliveryNotes: string
  recalled?: boolean
  holdReason?: string
  inspectionDate?: string
  inspectionNotes?: string
  cleanedDate?: string
}

// A demo listing can still be displayed if its inventory row is missing.
export type CatalogItem = Pick<Equipment, 'id' | 'name' | 'category' | 'partnerId' | 'condition'> &
  Partial<Pick<ItemDetails, 'model' | 'size' | 'accessories' | 'photo'>> & {
    description: string
  }

export type DemoEquipment = CatalogItem & { available: boolean }
export type CatalogRelease = { version: number, units: Equipment[] }
export type Availability = { availableToday: boolean, label: string, note: string }

export type EquipmentForm = ItemDetails & {
  availabilityNotes?: string
  deliveryNotes?: string
  inquiryOnly?: boolean
}
