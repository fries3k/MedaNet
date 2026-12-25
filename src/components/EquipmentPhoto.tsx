import type { CatalogItem } from '../types/equipment'

// Bundled photos for the 26 curated demo items.
const equipmentImages = import.meta.glob<string>('../assets/equipment/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default'
})

const icons: Record<string, string> = {
  Wheelchairs: '🦽', Walkers: '🚶', Crutches: '🩼',
  'Hospital beds': '🛏️', 'Patient lifts': '🏥',
  'Bathroom aids': '🛁', 'Shower chairs': '🚿'
}

export default function EquipmentPhoto({ item, large = false }: { item: CatalogItem, large?: boolean }) {
  // Uploaded offer photos take priority; demo photos match the item ID.
  const photo = item.photo || equipmentImages[`../assets/equipment/${item.id}.jpg`]

  return (
    <div className={`flex items-center justify-center bg-[#e5efe6] ${large ? 'h-80' : 'h-48'}`}>
      {photo ? (
        <img
          src={photo}
          alt={`Representative photo of ${item.name}`}
          loading="lazy"
          className="h-full w-full object-contain"
        />
      ) : (
        <span className="text-6xl" aria-label="Equipment photo unavailable" role="img">
          {icons[item.category] || '🩺'}
        </span>
      )}
    </div>
  )
}