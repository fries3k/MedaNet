// Add an approved photo at src/assets/home/equipment.webp to show it beside the offer.
const photos = import.meta.glob('../../assets/home/equipment.webp', { eager: true, import: 'default' })
export const offerPhoto = photos['../../assets/home/equipment.webp']
