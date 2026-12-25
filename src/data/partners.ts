import type { Partner } from '../types/accounts'

// Fictional lending partners used across MedaNet (demo data, not real organizations)
export const partners: Partner[] = [
  {
    id: 'sarajevo-mobility-hub',
    name: 'Sarajevo Mobility Hub',
    city: 'Sarajevo',
    address: 'Ulica Lipa 14, 71000 Sarajevo',
    pickup: 'Ground floor, side entrance',
    hours: 'Mon–Fri 09:00–17:00',
    phone: '+387 33 000 101',
    email: 'sarajevo@medanet.example',
    categories: ['Wheelchairs', 'Walkers', 'Crutches', 'Bathroom aids'],
    delivery: true,
    description: 'A community organization that lends mobility equipment to families across the Sarajevo area.',
  },
  {
    id: 'mostar-community-care',
    name: 'Mostar Community Care',
    city: 'Mostar',
    address: 'Ulica Javora 7, 88000 Mostar',
    pickup: 'Reception desk',
    hours: 'Mon–Sat 08:00–14:00',
    phone: '+387 36 000 202',
    email: 'mostar@medanet.example',
    categories: ['Walkers', 'Crutches', 'Shower chairs'],
    delivery: false,
    description: 'Volunteers who check, clean and lend equipment to older residents and their caregivers.',
  },
  {
    id: 'tuzla-care-corner',
    name: 'Tuzla Care Corner',
    city: 'Tuzla',
    address: 'Ulica Breza 21, 75000 Tuzla',
    pickup: 'Back entrance, ring the bell',
    hours: 'Tue–Fri 10:00–18:00',
    phone: '+387 35 000 303',
    email: 'tuzla@medanet.example',
    categories: ['Hospital beds', 'Wheelchairs', 'Patient lifts'],
    delivery: true,
    description: 'Specialist partner for larger equipment such as hospital beds, including transport and setup by arrangement.',
  },
  {
    id: 'banja-luka-home-aid',
    name: 'Banja Luka Home Aid',
    city: 'Banja Luka',
    address: 'Ulica Kestena 3, 78000 Banja Luka',
    pickup: 'Main entrance',
    hours: 'Mon–Fri 08:30–16:30',
    phone: '+387 51 000 404',
    email: 'banjaluka@medanet.example',
    categories: ['Wheelchairs', 'Walkers', 'Bathroom aids'],
    delivery: false,
    description: 'Helps people recovering at home find the equipment they need for a few weeks.',
  },
  {
    id: 'zenica-neighbourhood-point',
    name: 'Zenica Neighbourhood Point',
    city: 'Zenica',
    address: 'Ulica Jasena 9, 72000 Zenica',
    pickup: 'Community room, first floor',
    hours: 'Wed–Sat 09:00–15:00',
    phone: '+387 32 000 505',
    email: 'zenica@medanet.example',
    categories: ['Crutches', 'Walkers', 'Shower chairs'],
    delivery: false,
    description: 'A neighbourhood center that collects donated equipment and lends it to local families.',
  },
]

export const cities = [...new Set(partners.map((partner) => partner.city))]

export function getPartner(id: string): Partner | undefined {
  return partners.find((partner) => partner.id === id)
}