
import { Link } from 'react-router'
import { getPartner } from '../data/partners'

// Import the real wheelchair photo.
import wheelchairImage from '../assets/equipment/wheelchair.jpg'

// Icons for equipment categories without photos yet.
const categoryIcons = {
  Wheelchairs: '🦽',
  Walkers: '🚶',
  Crutches: '🩼',
  'Hospital beds': '🛏️',
  'Patient lifts': '🏥',
  'Bathroom aids': '🛁',
  'Shower chairs': '🚿'
}

// Display one equipment item.
export default function EquipmentCard({ item }) {

  // Find the partner that provides this equipment.
  const partner = getPartner(item.partnerId)

  // Choose an icon based on the equipment category.
  const icon = categoryIcons[item.category] || '🩺'

  // Check if this equipment is a wheelchair.
  const isWheelchair = item.category === 'Wheelchairs'

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-xl border border-[#d5e4df] bg-white shadow-sm">

      {/* Equipment photo or category icon */}
      <div className="flex h-44 items-center justify-center bg-[#e5efe6]">

        {isWheelchair ? (

          // Show the real wheelchair photo.
          <img
            src={wheelchairImage}
            alt="Representative wheelchair"
            className="h-full w-full object-contain"
            loading="lazy"
          />

        ) : (

          // Show an icon if the category has no photo yet.
          <span className="text-6xl" aria-hidden="true">
            {icon}
          </span>

        )}

      </div>

      {/* Equipment information */}
      <div className="flex flex-1 flex-col p-5">

        {/* Equipment category */}
        <p className="text-sm text-gray-500">
          {item.category}
        </p>

        {/* Equipment name */}
        <h3 className="mt-2 text-xl font-bold">
          {item.name}
        </h3>

        {/* Short description */}
        <p className="mt-3 text-sm text-gray-600">
          {item.description}
        </p>

        {/* Partner name and city */}
        <p className="mt-4 text-sm">
          📍 {partner?.name} — {partner?.city}
        </p>

        {/* Equipment condition */}
        <p className="mt-2 text-sm">
          Condition: {item.condition}
        </p>

        {/* Availability status */}
        <p
          className={`mt-3 font-semibold ${
            item.available
              ? 'text-green-700'
              : 'text-red-600'
          }`}
        >
          {item.available ? '● Available' : '● Not available'}
        </p>

        {/* Button to open the equipment details page */}
        <Link
          to={`/equipment/${item.id}`}
          className="mt-auto pt-5"
        >
          <span className="inline-block rounded-lg bg-[#104c42] px-5 py-3 font-semibold text-white hover:bg-[#0c362b]">
            View details
          </span>
        </Link>

      </div>
    </article>
  )
}
