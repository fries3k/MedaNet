
 // Fictional medical equipment for the MedaNet demo.
 // Each item belongs to one of our five partner organizations.
 // This is sample data, not real inventory.

export const equipmentItems = [

  // ===== SARAJEVO MOBILITY HUB =====

  {
    id: 'wheelchair-1',
    name: 'Manual Wheelchair',
    category: 'Wheelchairs',
    partnerId: 'sarajevo-mobility-hub',
    condition: 'Good',
    available: true,
    description: 'Standard wheelchair for everyday mobility.'
  },
  {
    id: 'wheelchair-3',
    name: 'Transport Wheelchair',
    category: 'Wheelchairs',
    partnerId: 'sarajevo-mobility-hub',
    condition: 'Very good',
    available: false,
    description: 'Lightweight wheelchair for assisted transport.'
  },
  {
    id: 'walker-2',
    name: 'Folding Walker',
    category: 'Walkers',
    partnerId: 'sarajevo-mobility-hub',
    condition: 'Good',
    available: true,
    description: 'Foldable walking support for indoor use.'
  },
  {
    id: 'crutches-2',
    name: 'Forearm Crutches',
    category: 'Crutches',
    partnerId: 'sarajevo-mobility-hub',
    condition: 'Very good',
    available: true,
    description: 'Adjustable forearm crutches for walking support.'
  },
  {
    id: 'bathroom-1',
    name: 'Raised Toilet Seat',
    category: 'Bathroom aids',
    partnerId: 'sarajevo-mobility-hub',
    condition: 'Good',
    available: true,
    description: 'Raised seat that makes sitting down easier.'
  },
  {
    id: 'bathroom-2',
    name: 'Bath Transfer Bench',
    category: 'Bathroom aids',
    partnerId: 'sarajevo-mobility-hub',
    condition: 'Very good',
    available: true,
    description: 'Bench designed to assist transfers into a bathtub.'
  },

  // ===== MOSTAR COMMUNITY CARE =====

  {
    id: 'walker-1',
    name: 'Walking Frame',
    category: 'Walkers',
    partnerId: 'mostar-community-care',
    condition: 'Very good',
    available: true,
    description: 'Stable walking frame for additional support.'
  },
  {
    id: 'walker-3',
    name: 'Rollator Walker',
    category: 'Walkers',
    partnerId: 'mostar-community-care',
    condition: 'Good',
    available: true,
    description: 'Wheeled walker with handles and brakes.'
  },
  {
    id: 'crutches-3',
    name: 'Underarm Crutches',
    category: 'Crutches',
    partnerId: 'mostar-community-care',
    condition: 'Good',
    available: true,
    description: 'Adjustable underarm crutches for temporary use.'
  },
  {
    id: 'shower-1',
    name: 'Shower Chair',
    category: 'Shower chairs',
    partnerId: 'mostar-community-care',
    condition: 'Very good',
    available: false,
    description: 'Water-resistant chair for seated showering.'
  },

  // ===== TUZLA CARE CORNER =====

  {
    id: 'bed-1',
    name: 'Hospital Bed',
    category: 'Hospital beds',
    partnerId: 'tuzla-care-corner',
    condition: 'Good',
    available: false,
    description: 'Adjustable bed for home care.'
  },
  {
    id: 'bed-2',
    name: 'Adjustable Hospital Bed',
    category: 'Hospital beds',
    partnerId: 'tuzla-care-corner',
    condition: 'Very good',
    available: true,
    description: 'Care bed with adjustable head and leg sections.'
  },
  {
    id: 'wheelchair-4',
    name: 'Reclining Wheelchair',
    category: 'Wheelchairs',
    partnerId: 'tuzla-care-corner',
    condition: 'Good',
    available: true,
    description: 'Wheelchair with an adjustable reclining backrest.'
  },
  {
    id: 'lift-1',
    name: 'Mobile Patient Lift',
    category: 'Patient lifts',
    partnerId: 'tuzla-care-corner',
    condition: 'Very good',
    available: true,
    description: 'Patient transfer equipment requiring partner assistance.'
  },
  {
    id: 'lift-2',
    name: 'Compact Patient Lift',
    category: 'Patient lifts',
    partnerId: 'tuzla-care-corner',
    condition: 'Good',
    available: false,
    description: 'Compact lifting equipment for assisted transfers.'
  },

  // ===== BANJA LUKA HOME AID =====

  {
    id: 'wheelchair-2',
    name: 'Lightweight Wheelchair',
    category: 'Wheelchairs',
    partnerId: 'banja-luka-home-aid',
    condition: 'Very good',
    available: true,
    description: 'Lightweight wheelchair with a folding frame.'
  },
  {
    id: 'wheelchair-5',
    name: 'Folding Transit Wheelchair',
    category: 'Wheelchairs',
    partnerId: 'banja-luka-home-aid',
    condition: 'Good',
    available: true,
    description: 'Compact wheelchair for assisted travel.'
  },
  {
    id: 'walker-4',
    name: 'Four-Wheel Rollator',
    category: 'Walkers',
    partnerId: 'banja-luka-home-aid',
    condition: 'Very good',
    available: true,
    description: 'Four-wheel walker with brakes and a resting seat.'
  },
  {
    id: 'bathroom-3',
    name: 'Toilet Safety Frame',
    category: 'Bathroom aids',
    partnerId: 'banja-luka-home-aid',
    condition: 'Good',
    available: true,
    description: 'Support frame with handles for toilet transfers.'
  },
  {
    id: 'bathroom-4',
    name: 'Non-Slip Bath Seat',
    category: 'Bathroom aids',
    partnerId: 'banja-luka-home-aid',
    condition: 'Good',
    available: false,
    description: 'Bath seat with a non-slip sitting surface.'
  },

  // ===== ZENICA NEIGHBOURHOOD POINT =====

  {
    id: 'crutches-1',
    name: 'Adjustable Crutches',
    category: 'Crutches',
    partnerId: 'zenica-neighbourhood-point',
    condition: 'Good',
    available: true,
    description: 'Height-adjustable crutches for walking assistance.'
  },
  {
    id: 'crutches-4',
    name: 'Lightweight Forearm Crutches',
    category: 'Crutches',
    partnerId: 'zenica-neighbourhood-point',
    condition: 'Very good',
    available: true,
    description: 'Lightweight crutches with forearm support.'
  },
  {
    id: 'walker-5',
    name: 'Standard Walker',
    category: 'Walkers',
    partnerId: 'zenica-neighbourhood-point',
    condition: 'Good',
    available: true,
    description: 'Basic walking frame with four stable legs.'
  },
  {
    id: 'walker-6',
    name: 'Two-Wheel Walker',
    category: 'Walkers',
    partnerId: 'zenica-neighbourhood-point',
    condition: 'Very good',
    available: true,
    description: 'Walking frame with two front wheels.'
  },
  {
    id: 'shower-2',
    name: 'Shower Stool',
    category: 'Shower chairs',
    partnerId: 'zenica-neighbourhood-point',
    condition: 'Good',
    available: true,
    description: 'Compact stool for seated showering.'
  }

]
