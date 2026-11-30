import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { pharmacyOrderService } from '../../services/pharmacyOrderService'
import { useLanguage } from '../../context/LanguageContext'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

export default function FindPharmacy() {
  const { t } = useLanguage()
  const navigate = useNavigate()

  const [pharmacies, setPharmacies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [pinCode, setPinCode] = useState('')
  const [deliveryOnly, setDeliveryOnly] = useState(false)
  const [selectedPharmacy, setSelectedPharmacy] = useState(null)

  const loadPharmacies = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const params = {}
      if (search.trim()) params.search = search.trim()
      if (pinCode.trim()) params.pinCode = pinCode.trim()
      if (deliveryOnly) params.deliveryAvailable = 'true'

      const res = await pharmacyOrderService.findPharmacies(params)
      setPharmacies(res.data?.data?.pharmacies || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load approved pharmacies.')
    } finally {
      setLoading(false)
    }
  }, [search, pinCode, deliveryOnly])

  useEffect(() => {
    loadPharmacies()
  }, [loadPharmacies])

  function handleSelectForOrder(pharmacy) {
    navigate(`/patient/orders?pharmacyId=${pharmacy.id}`)
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title={t('findPharmacyTitle') || 'Find a Pharmacy'}
        subtitle={t('findPharmacySubtitle') || 'Discover admin-verified pharmacies, check delivery coverage, and order prescribed medicines.'}
        badge="Verified Pharmacies Only"
        badgeColor="bg-teal-50 text-teal-700"
      />

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
            {t('searchByNameCity') || 'Search by Pharmacy Name or City'}
          </label>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g., Apollo, Hyderabad..."
            className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
            {t('pinCode') || 'PIN Code'}
          </label>
          <input
            type="text"
            value={pinCode}
            onChange={(e) => setPinCode(e.target.value)}
            placeholder="e.g., 500001"
            className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
        </div>

        <div className="flex items-center justify-between gap-2 pb-1">
          <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={deliveryOnly}
              onChange={(e) => setDeliveryOnly(e.target.checked)}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span>{t('deliveryAvailable') || 'Delivery Available'}</span>
          </label>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-100 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading verified pharmacies..." />
      ) : pharmacies.length === 0 ? (
        <EmptyState
          icon="🏥"
          title="No Approved Pharmacies Found"
          message="Try clearing your search filters or checking a nearby PIN code."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pharmacies.map((ph) => (
            <div
              key={ph.id}
              className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 flex flex-col justify-between gap-4 hover:shadow-md transition"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-gray-900">{ph.pharmacyName}</h3>
                    <p className="text-[11px] text-gray-500">Contact: {ph.contactPersonName}</p>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700">
                    ✓ Verified
                  </span>
                </div>

                <div className="text-xs text-gray-600 space-y-1">
                  <p>
                    <span className="font-semibold text-gray-800">Address:</span> {ph.address}
                    {ph.city ? `, ${ph.city}` : ''}
                    {ph.pinCode ? ` - ${ph.pinCode}` : ''}
                  </p>
                  {ph.phone && (
                    <p>
                      <span className="font-semibold text-gray-800">Phone:</span> {ph.phone}
                    </p>
                  )}
                  {ph.operatingHours && (
                    <p>
                      <span className="font-semibold text-gray-800">Hours:</span> {ph.operatingHours}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                      ph.deliveryAvailable
                        ? 'bg-green-50 text-green-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {ph.deliveryAvailable ? '🚚 Home Delivery Available' : '🏪 Pickup Only'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
                <button
                  onClick={() => setSelectedPharmacy(ph)}
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 transition"
                >
                  View Details
                </button>
                <button
                  onClick={() => handleSelectForOrder(ph)}
                  className="flex-1 px-3 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition"
                >
                  {t('orderMedicines') || 'Order Medicines'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pharmacy Details Modal */}
      {selectedPharmacy && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-gray-900">{selectedPharmacy.pharmacyName}</h3>
                <p className="text-xs text-teal-600 font-semibold">Admin-Verified Pharmacy Partner</p>
              </div>
              <button
                onClick={() => setSelectedPharmacy(null)}
                className="text-gray-400 hover:text-gray-700 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs text-gray-700 bg-gray-50 p-4 rounded-xl">
              <p><strong>Contact Person:</strong> {selectedPharmacy.contactPersonName}</p>
              <p><strong>Email:</strong> {selectedPharmacy.email || '—'}</p>
              <p><strong>Phone:</strong> {selectedPharmacy.phone || 'Not provided'}</p>
              <p>
                <strong>Address:</strong> {selectedPharmacy.address}
                {selectedPharmacy.city ? `, ${selectedPharmacy.city}` : ''}
                {selectedPharmacy.pinCode ? ` - ${selectedPharmacy.pinCode}` : ''}
              </p>
              <p><strong>Operating Hours:</strong> {selectedPharmacy.operatingHours || 'Not specified'}</p>
              <p>
                <strong>Delivery:</strong>{' '}
                {selectedPharmacy.deliveryAvailable ? 'Home Delivery Available' : 'Store Pickup Only'}
              </p>
              {selectedPharmacy.serviceableAreas?.length > 0 && (
                <p>
                  <strong>Serviceable Areas:</strong> {selectedPharmacy.serviceableAreas.join(', ')}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setSelectedPharmacy(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
              >
                Close
              </button>
              <button
                onClick={() => handleSelectForOrder(selectedPharmacy)}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
              >
                Proceed to Order Medicines
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
