import { useState, useEffect, useCallback } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { pharmacyOrderService } from '../../services/pharmacyOrderService'
import { prescriptionService } from '../../services/prescriptionService'
import { useLanguage } from '../../context/LanguageContext'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

const STATUS_COLORS = {
  REQUEST_SUBMITTED: 'bg-blue-50 text-blue-700',
  AWAITING_PHARMACY_CONFIRMATION: 'bg-amber-50 text-amber-700',
  NEEDS_CLARIFICATION: 'bg-orange-50 text-orange-700',
  QUOTATION_SENT: 'bg-purple-50 text-purple-700',
  AWAITING_PATIENT_CONFIRMATION: 'bg-purple-50 text-purple-700',
  ACCEPTED: 'bg-teal-50 text-teal-700',
  PREPARING: 'bg-indigo-50 text-indigo-700',
  READY_FOR_DISPATCH: 'bg-cyan-50 text-cyan-700',
  OUT_FOR_DELIVERY: 'bg-sky-50 text-sky-700',
  DELIVERED: 'bg-green-50 text-green-700',
  REJECTED: 'bg-red-50 text-red-700',
  CANCELLED: 'bg-gray-100 text-gray-600',
}

export default function PatientOrders() {
  const { t } = useLanguage()
  const [searchParams] = useSearchParams()
  const preselectedPharmacyId = searchParams.get('pharmacyId') || ''

  const [tab, setTab] = useState(preselectedPharmacyId ? 'create' : 'orders')
  const [orders, setOrders] = useState([])
  const [prescriptions, setPrescriptions] = useState([])
  const [pharmacies, setPharmacies] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedOrder, setSelectedOrder] = useState(null)

  const [selectedRxId, setSelectedRxId] = useState('')
  const [selectedPharmacyId, setSelectedPharmacyId] = useState(preselectedPharmacyId)
  const [quantities, setQuantities] = useState({})
  const [fullAddress, setFullAddress] = useState('')
  const [city, setCity] = useState('')
  const [pinCode, setPinCode] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const [oRes, rxRes, phRes] = await Promise.all([
        pharmacyOrderService.getMyOrders(),
        prescriptionService.getMyPrescriptions(),
        pharmacyOrderService.findPharmacies(),
      ])
      setOrders(oRes.data?.data?.orders || [])
      const allRx = rxRes.data?.data?.prescriptions || []
      const eligible = allRx.filter(
        (rx) => rx.sourceType === 'DOCTOR_ISSUED' || rx.verificationStatus === 'VERIFIED_BY_PATIENT'
      )
      setPrescriptions(eligible)
      setPharmacies(phRes.data?.data?.pharmacies || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load orders data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const selectedRx = prescriptions.find((rx) => (rx._id || rx.id) === selectedRxId)

  const rxMedicines = selectedRx
    ? (selectedRx.sourceType === 'DOCTOR_ISSUED' && selectedRx.medications?.length > 0
        ? selectedRx.medications
        : selectedRx.extractedMedicines?.length > 0
        ? selectedRx.extractedMedicines
        : selectedRx.medications || []
      )
        .map((m, idx) => ({
          idx,
          name: m?.medicineName?.value || m?.medicineName || m?.name || '',
          strength: m?.strength?.value || m?.strength || m?.dosage || '',
        }))
        .filter((m) => m.name)
    : []

  async function handleCreateOrder(e) {
    e.preventDefault()
    setError('')
    setFeedback('')

    if (!selectedRxId || !selectedPharmacyId) {
      setError('Please select both an eligible prescription and an approved pharmacy.')
      return
    }
    if (fullAddress.trim().length < 5) {
      setError('Please enter a valid delivery address.')
      return
    }

    try {
      setSubmitting(true)
      await pharmacyOrderService.createOrder({
        pharmacyId: selectedPharmacyId,
        prescriptionId: selectedRxId,
        deliveryAddress: {
          fullAddress: fullAddress.trim(),
          city: city.trim(),
          pinCode: pinCode.trim(),
          phone: phone.trim(),
        },
        requestedQuantities: quantities,
        notes: notes.trim(),
      })
      setFeedback(t('orderSubmitted') || 'Prescription order request submitted to pharmacy!')
      setSelectedRxId('')
      setQuantities({})
      setNotes('')
      setTab('orders')
      await loadData()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit order request.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleAcceptQuotation(orderId) {
    try {
      setError('')
      await pharmacyOrderService.acceptQuotation(orderId)
      setFeedback('Quotation accepted! Order confirmed with Cash on Delivery.')
      await loadData()
      const detail = await pharmacyOrderService.getOrderById(orderId)
      setSelectedOrder(detail.data?.data?.order || null)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to accept quotation.')
    }
  }

  async function handleRejectQuotation(orderId) {
    try {
      setError('')
      await pharmacyOrderService.rejectQuotation(orderId, { reason: 'Patient declined quotation' })
      setFeedback('Quotation declined and order cancelled.')
      await loadData()
      setSelectedOrder(null)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reject quotation.')
    }
  }

  async function handleCancelOrder(orderId) {
    try {
      setError('')
      await pharmacyOrderService.cancelOrder(orderId, { reason: 'Cancelled by patient' })
      setFeedback('Order cancelled.')
      await loadData()
      setSelectedOrder(null)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel order.')
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title={t('myOrdersTitle') || 'Pharmacy & Medicine Orders'}
        subtitle="Order medicines from verified prescriptions and track quotations and deliveries."
        actions={
          <div className="flex gap-2">
            <Link
              to="/patient/pharmacies"
              className="px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
            >
              🔍 {t('findPharmacyTitle') || 'Find a Pharmacy'}
            </Link>
            <button
              onClick={() => setTab(tab === 'create' ? 'orders' : 'create')}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700"
            >
              {tab === 'create' ? 'View My Orders' : `+ ${t('orderMedicines') || 'Order Medicines'}`}
            </button>
          </div>
        }
      />

      {feedback && (
        <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 text-xs font-semibold text-green-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading orders and prescriptions..." />
      ) : tab === 'create' ? (
        <form onSubmit={handleCreateOrder} className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-5 max-w-3xl">
          <div>
            <h3 className="text-base font-extrabold text-gray-900">{t('orderMedicines') || 'Create Prescription Order'}</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Only doctor-issued prescriptions or patient-verified prescriptions can be used. Medicine names and strengths are locked to the prescription.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              1. {t('selectPrescription') || 'Select Eligible Prescription'}
            </label>
            {prescriptions.length === 0 ? (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                No eligible prescriptions found. Upload and verify a prescription or consult a doctor first.
              </div>
            ) : (
              <select
                value={selectedRxId}
                onChange={(e) => {
                  setSelectedRxId(e.target.value)
                  setQuantities({})
                }}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">-- Select a prescription --</option>
                {prescriptions.map((rx) => (
                  <option key={rx._id || rx.id} value={rx._id || rx.id}>
                    {rx.title} ({rx.sourceType === 'DOCTOR_ISSUED' ? 'Doctor Issued' : 'Verified by Patient'})
                    {rx.doctorName ? ` — Dr. ${rx.doctorName}` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          {rxMedicines.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-700">Prescribed Medicines (Read-Only)</p>
              <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden">
                {rxMedicines.map((med) => (
                  <div key={med.idx} className="p-3 bg-gray-50/70 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-gray-900">{med.name}</p>
                      {med.strength && <p className="text-[11px] text-gray-500">Dosage/Strength: {med.strength}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] font-semibold text-gray-600">Qty:</label>
                      <input
                        type="number"
                        min={1}
                        value={quantities[String(med.idx)] || 1}
                        onChange={(e) =>
                          setQuantities((prev) => ({
                            ...prev,
                            [String(med.idx)]: Math.max(1, parseInt(e.target.value, 10) || 1),
                          }))
                        }
                        className="w-16 px-2 py-1 rounded-lg border border-gray-200 text-xs text-center"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              2. {t('selectPharmacy') || 'Select Approved Pharmacy'}
            </label>
            <select
              value={selectedPharmacyId}
              onChange={(e) => setSelectedPharmacyId(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="">-- Select a verified pharmacy --</option>
              {pharmacies.map((ph) => (
                <option key={ph.id} value={ph.id}>
                  {ph.pharmacyName} — {ph.city || ph.address} {ph.deliveryAvailable ? '(Delivery Available)' : '(Pickup)'}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-bold text-gray-700">3. {t('deliveryAddress') || 'Delivery Address'}</p>
            <input
              type="text"
              value={fullAddress}
              onChange={(e) => setFullAddress(e.target.value)}
              placeholder="House/Flat No, Street, Landmark"
              required
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City"
                className="px-3.5 py-2 rounded-xl border border-gray-200 text-xs outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                placeholder="PIN Code"
                className="px-3.5 py-2 rounded-xl border border-gray-200 text-xs outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contact Phone"
                className="px-3.5 py-2 rounded-xl border border-gray-200 text-xs outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Optional delivery instructions..."
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="p-3 rounded-xl bg-blue-50 text-[11px] text-blue-800 font-semibold">
            💵 Payment Mode: {t('codPayment') || 'Cash on Delivery (COD)'} — No online payment is charged upfront.
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTab('orders')}
              className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || prescriptions.length === 0}
              className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Order Request'}
            </button>
          </div>
        </form>
      ) : orders.length === 0 ? (
        <EmptyState
          icon="💊"
          title="No Medicine Orders Yet"
          message="Select a verified prescription and a participating pharmacy to place your first medicine order."
          action={{ label: 'Order Medicines', onClick: () => setTab('create') }}
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order._id}
              className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-extrabold text-gray-900">
                    Order #{order._id.slice(-6).toUpperCase()}
                  </span>
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${STATUS_COLORS[order.status] || 'bg-gray-100 text-gray-700'}`}>
                    {t(`orderStatus_${order.status}`) || order.status.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[10px] font-semibold text-gray-400">
                    {new Date(order.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-xs font-semibold text-gray-700">
                  Pharmacy: {order.pharmacyProfile?.pharmacyName || order.pharmacy?.name || 'Pharmacy'}
                </p>
                <p className="text-[11px] text-gray-500">
                  {order.items?.length || 0} medicine(s) • Payment: {order.paymentMethod}
                  {order.quotation?.totalAmount > 0 ? ` • Quotation Total: ₹${order.quotation.totalAmount}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setSelectedOrder(order)}
                  className="px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
                >
                  View Details & Timeline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-gray-900">
                  Order #{selectedOrder._id.slice(-6).toUpperCase()}
                </h3>
                <span className={`inline-block mt-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full ${STATUS_COLORS[selectedOrder.status] || ''}`}>
                  {selectedOrder.status.replace(/_/g, ' ')}
                </span>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-gray-400 hover:text-gray-700 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {selectedOrder.clarificationMessage && (
              <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-orange-800">
                <strong>Pharmacy Clarification Request:</strong> {selectedOrder.clarificationMessage}
              </div>
            )}

            <div>
              <h4 className="text-xs font-bold text-gray-700 uppercase mb-2">Ordered Medicines</h4>
              <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
                {selectedOrder.items?.map((item, i) => (
                  <div key={i} className="p-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-gray-900">{item.medicineName}</p>
                      <p className="text-[11px] text-gray-500">
                        {item.strength} • Requested Qty: {item.requestedQuantity}
                      </p>
                    </div>
                    {item.available !== null && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          item.available ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {item.available ? 'Available' : 'Unavailable'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {selectedOrder.quotation?.sentAt && (
              <div className="p-4 rounded-xl bg-purple-50/60 border border-purple-100 space-y-2 text-xs">
                <h4 className="font-bold text-purple-900">Pharmacy Quotation</h4>
                {selectedOrder.quotation.items?.map((qi, idx) => (
                  <div key={idx} className="flex justify-between text-gray-700">
                    <span>{qi.medicineName} × {qi.quantity}</span>
                    <span>₹{qi.subtotal}</span>
                  </div>
                ))}
                <div className="border-t border-purple-200 pt-2 space-y-1 text-gray-700">
                  <div className="flex justify-between"><span>Subtotal</span><span>₹{selectedOrder.quotation.subtotal}</span></div>
                  <div className="flex justify-between"><span>Delivery Charge</span><span>₹{selectedOrder.quotation.deliveryCharge}</span></div>
                  <div className="flex justify-between"><span>Taxes</span><span>₹{selectedOrder.quotation.taxes}</span></div>
                  <div className="flex justify-between font-extrabold text-gray-900 text-sm pt-1">
                    <span>Total (Cash on Delivery)</span>
                    <span>₹{selectedOrder.quotation.totalAmount}</span>
                  </div>
                </div>

                {['QUOTATION_SENT', 'AWAITING_PATIENT_CONFIRMATION'].includes(selectedOrder.status) && (
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => handleAcceptQuotation(selectedOrder._id)}
                      className="flex-1 py-2 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700"
                    >
                      Accept Quotation (COD)
                    </button>
                    <button
                      onClick={() => handleRejectQuotation(selectedOrder._id)}
                      className="flex-1 py-2 rounded-xl bg-red-50 text-red-700 font-bold hover:bg-red-100"
                    >
                      Decline Quotation
                    </button>
                  </div>
                )}
              </div>
            )}

            {(selectedOrder.deliveryDetails?.deliveryPartnerName || selectedOrder.deliveryDetails?.trackingReference) && (
              <div className="p-4 rounded-xl bg-sky-50 border border-sky-100 text-xs space-y-1">
                <h4 className="font-bold text-sky-900">Delivery Tracking</h4>
                {selectedOrder.deliveryDetails.deliveryPartnerName && (
                  <p><strong>Delivery Partner:</strong> {selectedOrder.deliveryDetails.deliveryPartnerName}</p>
                )}
                {selectedOrder.deliveryDetails.deliveryPartnerPhone && (
                  <p><strong>Contact:</strong> {selectedOrder.deliveryDetails.deliveryPartnerPhone}</p>
                )}
                {selectedOrder.deliveryDetails.trackingReference && (
                  <p><strong>Tracking Ref:</strong> {selectedOrder.deliveryDetails.trackingReference}</p>
                )}
                {selectedOrder.deliveryDetails.deliveryNotes && (
                  <p><strong>Notes:</strong> {selectedOrder.deliveryDetails.deliveryNotes}</p>
                )}
              </div>
            )}

            <div>
              <h4 className="text-xs font-bold text-gray-700 uppercase mb-2">Order Timeline</h4>
              <div className="space-y-2 border-l-2 border-blue-100 pl-3">
                {(selectedOrder.statusHistory || []).map((h, i) => (
                  <div key={i} className="text-xs">
                    <p className="font-bold text-gray-800">{h.newStatus.replace(/_/g, ' ')}</p>
                    {h.reason && <p className="text-[11px] text-gray-600">{h.reason}</p>}
                    <p className="text-[10px] text-gray-400">{new Date(h.timestamp).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-between pt-3 border-t border-gray-100">
              {!['OUT_FOR_DELIVERY', 'DELIVERED', 'REJECTED', 'CANCELLED'].includes(selectedOrder.status) ? (
                <button
                  onClick={() => handleCancelOrder(selectedOrder._id)}
                  className="px-4 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100"
                >
                  Cancel Order
                </button>
              ) : (
                <span />
              )}
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
