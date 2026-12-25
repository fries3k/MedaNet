import type { Partner } from '../types/accounts'
import type { Availability, CatalogItem } from '../types/equipment'
import { Link } from 'react-router'
import EquipmentPhoto from './EquipmentPhoto'

type EquipmentCardProps = {
  item: CatalogItem
  availability: Availability
  partner?: Partner
}

// Card uses current inventory status, never the demo-only item.available flag.
export default function EquipmentCard({ item, availability, partner }: EquipmentCardProps) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-[#d5e4df] bg-white shadow-sm">
      <EquipmentPhoto item={item} />

      <div className="flex flex-1 flex-col p-5">
        <p className="text-sm text-gray-500">{item.category}</p>
        <h3 className="mt-2 text-xl font-bold">{item.name}</h3>
        <p className="mt-3 text-sm text-gray-600">{item.description}</p>
        <p className="mt-4 text-sm">
          📍 {partner?.name || 'Unknown partner'}
          {partner?.city ? ` — ${partner.city}` : ''}
        </p>
        <p className="mt-2 text-sm">Condition: {item.condition}</p>
        <p className={`mt-3 font-semibold ${availability.availableToday ? 'text-green-700' : 'text-red-600'}`}>
          ● {availability.label}
        </p>
        {availability.note && <p className="mt-2 text-xs text-gray-500">{availability.note}</p>}

        <Link to={`/equipment/${encodeURIComponent(item.id)}`} className="mt-auto pt-5">
          <span className="inline-block rounded-lg bg-[#104c42] px-5 py-3 font-semibold text-white hover:bg-[#0c362b]">
            View details
          </span>
        </Link>
      </div>
    </article>
  )
}