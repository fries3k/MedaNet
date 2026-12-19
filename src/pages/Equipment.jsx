
import { useState } from 'react'
import { Link } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import EquipmentCard from '../components/EquipmentCard'
import { equipmentItems } from '../data/equipment'
import { getPartner, cities } from '../data/partners'

export default function Equipment() {

  // Store the user's filter selections.
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [city, setCity] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)

  // Get the equipment categories without duplicates.
  const categories = [
    ...new Set(equipmentItems.map((item) => item.category))
  ]

  // Filter equipment based on the user's selections.
  const filteredItems = equipmentItems.filter((item) => {

    // Find the partner of this equipment.
    const partner = getPartner(item.partnerId)

    // Check if the search text matches the equipment or partner.
    const matchesSearch =
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      (partner?.name || '').toLowerCase().includes(search.toLowerCase())

    // Check category and city.
    const matchesCategory =
      category === '' || item.category === category

    const matchesCity =
      city === '' || partner?.city === city

    // Check availability.
    const matchesAvailability =
      !availableOnly || item.available

    // Show an item only if all filters match.
    return (
      matchesSearch &&
      matchesCategory &&
      matchesCity &&
      matchesAvailability
    )
  })

  // Reset all filters to their default values.
  function clearFilters() {
    setSearch('')
    setCategory('')
    setCity('')
    setAvailableOnly(false)
  }

  return (
    <PageLayout title="Borrow equipment">

      <Link className="text-link" to="/borrow/how-it-works">
        How borrowing works
      </Link>

      <div className="catalog-layout">

        {/* Filter section */}
        <aside aria-label="Equipment filters">
          <PageSection id="filters" title="Filters">

            <div className="mt-6 flex flex-col gap-5">

              {/* Search input */}
              <label className="flex flex-col gap-2">
                <span className="font-semibold">Search equipment</span>
                <input
                  type="text"
                  placeholder="Search equipment..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-3"
                />
              </label>

              {/* Category filter */}
              <label className="flex flex-col gap-2">
                <span className="font-semibold">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-3"
                >
                  <option value="">All categories</option>

                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              {/* City filter */}
              <label className="flex flex-col gap-2">
                <span className="font-semibold">City</span>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-3"
                >
                  <option value="">All cities</option>

                  {cities.map((place) => (
                    <option key={place} value={place}>
                      {place}
                    </option>
                  ))}
                </select>
              </label>

              {/* Availability filter */}
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="h-5 w-5"
                />
                <span>Available only</span>
              </label>

              {/* Reset filters */}
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg border border-gray-300 px-4 py-3 font-semibold hover:bg-gray-100"
              >
                Clear filters
              </button>

            </div>

          </PageSection>
        </aside>

        {/* Equipment results section */}
        <PageSection id="results" title="Equipment results">

          <p className="mt-3 text-sm">
            {filteredItems.length} equipment items found
          </p>

          {/* Display the filtered equipment cards */}
          {filteredItems.length > 0 ? (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              {filteredItems.map((item) => (
                <EquipmentCard
                  key={item.id}
                  item={item}
                />
              ))}
            </div>
          ) : (
            <p className="mt-6 rounded-lg bg-gray-100 p-5">
              No equipment found. Try changing your filters.
            </p>
          )}

        </PageSection>
      </div>

    </PageLayout>
  )
}
