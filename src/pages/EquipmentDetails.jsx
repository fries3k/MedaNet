
import { Link, useParams } from 'react-router'
import PageLayout, { PageSection, PartnerLink } from '../components/PageLayout'
import { equipmentItems } from '../data/equipment'
import { getPartner } from '../data/partners'

export default function EquipmentDetails() {

  // Get the equipment ID from the URL.
  const { id } = useParams()

  // Find the selected equipment using its ID.
  const item = equipmentItems.find((equipment) => equipment.id === id)

  // Show a message if the equipment does not exist.
  if (!item) {
    return (
      <PageLayout title="Equipment not found">
        <p>Sorry, this equipment could not be found.</p>

        <Link className="text-link" to="/equipment">
          Back to equipment
        </Link>
      </PageLayout>
    )
  }

  // Find the partner that provides this equipment.
  const partner = getPartner(item.partnerId)

  return (
    <PageLayout title={item.name}>

      {/* Back to the equipment catalog */}
      <Link className="text-link" to="/equipment">
        ← Back to equipment
      </Link>

      <div className="detail-layout">

        {/* Equipment information */}
        <PageSection id="information" title="Equipment information">

          <div className="mt-5 rounded-xl border border-gray-200 bg-white p-6">

            <p className="text-sm text-gray-500">
              {item.category}
            </p>

            <h3 className="mt-3 text-2xl font-bold">
              {item.name}
            </h3>

            <p className="mt-4">
              <strong>Condition:</strong> {item.condition}
            </p>

            {/* Show the availability of the item */}
            <p className={`mt-4 font-bold ${
              item.available ? 'text-green-700' : 'text-red-600'
            }`}>
              {item.available ? 'Available' : 'Not available'}
            </p>

            <p className="mt-4 text-sm text-gray-600">
              {item.available
                ? 'This equipment is currently available for borrowing.'
                : 'This equipment is currently unavailable.'}
            </p>

          </div>

        </PageSection>

        {/* Partner and pickup information */}
        <PageSection id="partner" title="Partner & pickup">

          <div className="mt-5 rounded-xl border border-gray-200 bg-white p-6">

            <h3 className="text-xl font-bold">
              {partner?.name || 'Partner information'}
            </h3>

            <p className="mt-3">
              <strong>City:</strong> {partner?.city || 'Not specified'}
            </p>

            <p className="mt-3">
              <strong>Address:</strong> {partner?.address || 'Not specified'}
            </p>

            <p className="mt-3">
              <strong>Pickup:</strong> {partner?.pickup || 'Contact the partner'}
            </p>

            <p className="mt-3">
              <strong>Opening hours:</strong> {partner?.hours || 'Not specified'}
            </p>

            <p className="mt-3">
              <strong>Delivery:</strong> {partner?.delivery ? 'Available by arrangement' : 'Not available'}
            </p>

            {/* Link to Semiha's partner profile page */}
            <div className="mt-5">
              <PartnerLink partnerId={item.partnerId} />
            </div>

          </div>

        </PageSection>

      </div>

    </PageLayout>
  )
}
