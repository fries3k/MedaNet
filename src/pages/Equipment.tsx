import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import PageLayout, { PageSection } from '../components/PageLayout'
import EquipmentCard from '../components/EquipmentCard'
import { useAccounts } from '../components/Accounts'
import PublicStatus from '../components/PublicStatus'
import { displayDay } from '../data/dates'
import { useCatalog } from '../data/catalogView'

export default function Equipment() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [city, setCity] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)
  const [params, setParams] = useSearchParams()
  const partnerId = params.get('partner') || undefined
  const { partners, directoryLoading, directoryError } = useAccounts()
  const results = useCatalog(undefined, partnerId)

  if (directoryLoading || directoryError || results.loading || results.error) {
    return <PageLayout title="Borrow equipment">
      <PublicStatus loading="Loading equipment…" error={directoryError || results.error}
        retry={directoryError ? undefined : results.retry} />
    </PageLayout>
  }

  const catalog = results.data ?? []
  const organization = partners.find(partner => partner.id === partnerId)
  const today = catalog[0]?.checkedOn
  const categories = [...new Set(catalog.map(item => item.category))].sort()
  const cities = [...new Set(partners.map(partner => partner.city))].sort()

  const filtered = catalog.map(item => {
    const partner = partners.find(row => row.id === item.partnerId)
    const availability = item.availability
    return { item, partner, availability }
  }).filter(({ item, partner, availability }) => {
    const term = search.trim().toLowerCase()
    const text = [item.name, item.model, partner?.name].join(' ').toLowerCase()
    return text.includes(term) &&
      (!category || category === item.category) &&
      (!city || city === partner?.city) &&
      (!availableOnly || availability.availableToday)
  })

  function clearFilters() {
    setSearch('')
    setCategory('')
    setCity('')
    setAvailableOnly(false)
    if (partnerId) setParams({})
  }

  return (
    <PageLayout title="Borrow equipment">
      <Link className="text-link" to="/borrow/how-it-works">How borrowing works</Link>

      <div className="catalog-layout">
        <aside aria-label="Equipment filters">
          <PageSection id="filters" title="Filters">
            <div className="mt-6 flex flex-col gap-5">
              <label className="flex flex-col gap-2">
                <span className="font-semibold">Search equipment</span>
                <input type="search" placeholder="Search equipment..." value={search}
                  onChange={event => setSearch(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-3" />
              </label>
              <label className="flex flex-col gap-2">
                <span className="font-semibold">Category</span>
                <select value={category} onChange={event => setCategory(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-3">
                  <option value="">All categories</option>
                  {categories.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-2">
                <span className="font-semibold">City</span>
                <select value={city} onChange={event => setCity(event.target.value)}
                  className="w-full rounded-lg border border-gray-300 p-3">
                  <option value="">All cities</option>
                  {cities.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-3">
                <input type="checkbox" checked={availableOnly}
                  onChange={event => setAvailableOnly(event.target.checked)} className="h-5 w-5" />
                <span>Available only</span>
              </label>
              <p className="text-xs text-gray-500">
                Availability is checked for today. Select your dates on an equipment details page.
              </p>
              <button type="button" onClick={clearFilters}
                className="rounded-lg border border-gray-300 px-4 py-3 font-semibold hover:bg-gray-100">
                Clear filters
              </button>
            </div>
          </PageSection>
        </aside>

        <PageSection id="results" title="Equipment results">
          <p className="mt-3 text-sm">
            {filtered.length} equipment items found{organization && ` at ${organization.name}`}
          </p>
          {today && <p className="mt-1 text-xs text-gray-500">
            Availability checked for {displayDay(today)}. Future dates are checked when requesting.
          </p>}
          {filtered.length ? (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              {filtered.map(({ item, partner, availability }) => (
                <EquipmentCard key={item.id} item={item} partner={partner} availability={availability} />
              ))}
            </div>
          ) : (
            <p className="mt-6 rounded-lg bg-gray-100 p-5">
              {catalog.length ? 'No equipment found. Try changing your filters.' : 'No equipment is listed yet.'}
            </p>
          )}
        </PageSection>
      </div>
    </PageLayout>
  )
}
