import { useState, useEffect, useCallback } from 'react'
import { pharmacyOrderService } from '../../services/pharmacyOrderService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

export default function PharmacyRequests() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [inventory, setInventory] = useState([])
  const [reviewItems, setReviewItems] = useState([])
  const [deliveryCharge, setDeliveryCharge] = useState(0)
  const [taxes, setTaxes] = useState(0)
  const [quoteNotes, setQuoteNotes] = useState('')
  const [clarifyMsg, setClarifyMsg] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true)
      const res = await pharmacyOrderService.getPharmacyOrders({ category: 'requests' })
      setRequests(res.data?.data?.orders || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load incoming requests.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  async function openReview(orderId) {
    try {
      setError('')
      setFeedback('')
      const res = await pharmacyOrderService.getPharmacyOrderById(orderId)
      const o = res.data?.data?.order
      const inv = res.data?.data?.inventory || []
      setSelectedOrder(o)
      setInventory(inv)

      // Pre-match prescribed items against non-expired inventory without altering prescription names
      const mapped = (o?.items || []).map((item) => {
        const match = inv.find(
          (m) =>
            !m.isExpired &&
            m.availableQuantity > 0 &&
            m.medicineName.toLowerCase().includes(item.medicineName.toLowerCase())
        )
        return {
          medicineName: item.medicineName,
          strength: item.strength,
          requestedQuantity: item.requestedQuantity || 1,
          available: item.available !== null ? item.available : Boolean(match),
          confirmedQuantity: item.confirmedQuantity ?? item.requestedQuantity ?? 1,
          unitPrice: item.unitPrice ?? match?.price ?? 0,
          inventoryRef: item.inventoryRef || match?._id || null,
          matchedStock: match ? match.availableQuantity : null,
        }
      })
      setReviewItems(mapped)
      setClarifyMsg('')
      setRejectReason('')
      setDeliveryCharge(0)
      setTaxes(0)
      setQuoteNotes('')
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load order details.')
    }
  }

  async function handleViewRxFile(orderId) {
    try {
      const res = await pharmacyOrderService.getOrderPrescriptionFile(orderId)
      const url = URL.createObjectURL(res.data)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      setError(err.response?.data?.message || 'Prescription file is not attached or unavailable.')
    }
  }

  async function handleReviewAction(action) {
    if (!selectedOrder) return
    setError('')
    try {
      setSubmitting(true)
      await pharmacyOrderService.reviewOrder(selectedOrder._id, {
        action,
        clarificationMessage: clarifyMsg.trim(),
        rejectionReason: rejectReason.trim(),
        items: reviewItems.map((i) => ({
          medicineName: i.medicineName,
          available: Boolean(i.available),
          confirmedQuantity: Number(i.confirmedQuantity) || 0,
          unitPrice: Number(i.unitPrice) || 0,
          inventoryRef: i.inventoryRef || null,
        })),
      })
      setFeedback(`Request updated (${action.replace(/_/g, ' ')}).`)
      if (action === 'REJECT' || action === 'NEEDS_CLARIFICATION') {
        setSelectedOrder(null)
      }
      await loadRequests()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save review.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSendQuotation() {
    if (!selectedOrder) return
    setError('')
    try {
      setSubmitting(true)
      // Save availability first
      await pharmacyOrderService.reviewOrder(selectedOrder._id, {
        action: 'CONFIRM_AVAILABILITY',
        items: reviewItems.map((i) => ({
          medicineName: i.medicineName,
          available: Boolean(i.available),
          confirmedQuantity: i.available ? Number(i.confirmedQuantity) || 0 : 0,
          unitPrice: Number(i.unitPrice) || 0,
          inventoryRef: i.inventoryRef || null,
        })),
      })

      const quoteItems = reviewItems
        .filter((i) => i.available && Number(i.confirmedQuantity) > 0)
        .map((i) => ({
          medicineName: i.medicineName,
          quantity: Number(i.confirmedQuantity),
          unitPrice: Number(i.unitPrice) || 0,
        }))

      if (quoteItems.length === 0) {
        setError('At least one available medicine with quantity > 0 is required to send a quotation.')
        return
      }

      await pharmacyOrderService.sendQuotation(selectedOrder._id, {
        items: quoteItems,
        deliveryCharge: Number(deliveryCharge) || 0,
        taxes: Number(taxes) || 0,
        notes: quoteNotes.trim(),
      })

      setFeedback('Quotation sent to patient!')
      setSelectedOrder(null)
      await loadRequests()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send quotation.')
    } finally {
      setSubmitting(false)
    }
  }

  const subtotal = reviewItems
    .filter((i) => i.available)
    .reduce((sum, i) => sum + (Number(i.confirmedQuantity) || 0) * (Number(i.unitPrice) || 0), 0)
  const grandTotal = subtotal + (Number(deliveryCharge) || 0) + (Number(taxes) || 0)

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="Incoming Prescription Requests"
        subtitle="Verify medicine availability against your inventory, request clarifications, or send quotations. Never substitute prescribed medicines."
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
        <LoadingState message="Loading incoming requests..." />
      ) : requests.length === 0 ? (
        <EmptyState
          icon="📥"
          title="No Incoming Requests"
          message="When patients submit prescription order requests to your pharmacy, they will appear here."
        />
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <div
              key={req._id}
              className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-gray-900">
                    Request #{req._id.slice(-6).toUpperCase()}
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700">
                    {req.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-xs font-semibold text-gray-700">
                  Patient: {req.patient?.name || 'Patient'} {req.patient?.phone ? `(${req.patient.phone})` : ''}
                </p>
                <p className="text-[11px] text-gray-500">
                  Address: {req.deliveryAddress?.fullAddress} {req.deliveryAddress?.pinCode ? `- ${req.deliveryAddress.pinCode}` : ''}
                </p>
                <p className="text-[11px] text-gray-400">
                  {req.items?.length || 0} medicine(s) • Submitted {new Date(req.createdAt).toLocaleString()}
                </p>
              </div>

              <button
                onClick={() => openReview(req._id)}
                className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 shrink-0"
              >
                Review & Quote
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5 shadow-xl text-xs">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-extrabold text-gray-900">
                  Review Request #{selectedOrder._id.slice(-6).toUpperCase()}
                </h3>
                <p className="text-gray-500">
                  Patient: {selectedOrder.patient?.name} • {selectedOrder.deliveryAddress?.fullAddress}
                </p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="text-gray-400 font-bold text-lg">
                ✕
              </button>
            </div>

            {selectedOrder.prescription?.storageKey && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-blue-50 border border-blue-100">
                <span className="font-semibold text-blue-900">
                  Original Prescription Document ({selectedOrder.prescription.originalFileName || 'Attachment'})
                </span>
                <button
                  type="button"
                  onClick={() => handleViewRxFile(selectedOrder._id)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700"
                >
                  View Document
                </button>
              </div>
            )}

            {/* Medicine Availability & Pricing */}
            <div className="space-y-2">
              <h4 className="font-bold text-gray-800 uppercase">Prescribed Medicines (Check Availability & Price)</h4>
              <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl">
                {reviewItems.map((item, idx) => (
                  <div key={idx} className="p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <div className="sm:col-span-4">
                      <p className="font-bold text-gray-900">{item.medicineName}</p>
                      <p className="text-[11px] text-gray-500">
                        {item.strength} • Req Qty: {item.requestedQuantity}
                        {item.matchedStock !== null ? ` • In Stock: ${item.matchedStock}` : ''}
                      </p>
                    </div>
                    <div className="sm:col-span-3">
                      <select
                        value={item.inventoryRef || ''}
                        onChange={(e) => {
                          const invId = e.target.value || null
                          const invObj = inventory.find((m) => m._id === invId)
                          setReviewItems((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? {
                                    ...row,
                                    inventoryRef: invId,
                                    unitPrice: invObj ? invObj.price : row.unitPrice,
                                    matchedStock: invObj ? invObj.availableQuantity : null,
                                    available: invObj ? !invObj.isExpired && invObj.availableQuantity > 0 : row.available,
                                  }
                                : row
                            )
                          )
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-gray-200 text-[11px]"
                      >
                        <option value="">-- Match Inventory --</option>
                        {inventory
                          .filter((m) => !m.isExpired && m.availableQuantity > 0)
                          .map((m) => (
                            <option key={m._id} value={m._id}>
                              {m.medicineName} (Qty: {m.availableQuantity}, ₹{m.price})
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="flex items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={item.available}
                          onChange={(e) =>
                            setReviewItems((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, available: e.target.checked } : row))
                            )
                          }
                        />
                        <span>Available</span>
                      </label>
                    </div>
                    <div className="sm:col-span-1">
                      <input
                        type="number"
                        min={0}
                        value={item.confirmedQuantity}
                        onChange={(e) =>
                          setReviewItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, confirmedQuantity: e.target.value } : row))
                          )
                        }
                        title="Confirmed Qty"
                        className="w-full px-2 py-1 rounded-lg border border-gray-200 text-center"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={item.unitPrice}
                        onChange={(e) =>
                          setReviewItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, unitPrice: e.target.value } : row))
                          )
                        }
                        placeholder="Unit ₹"
                        className="w-full px-2 py-1 rounded-lg border border-gray-200 text-right"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quotation Summary */}
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
              <h4 className="font-bold text-gray-800">Quotation Breakdown</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Delivery Charge (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={deliveryCharge}
                    onChange={(e) => setDeliveryCharge(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-gray-200 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">Taxes (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={taxes}
                    onChange={(e) => setTaxes(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-gray-200 bg-white"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <p className="text-[11px] text-gray-500">Subtotal: ₹{subtotal.toFixed(2)}</p>
                  <p className="text-sm font-extrabold text-gray-900">Total: ₹{grandTotal.toFixed(2)}</p>
                </div>
              </div>
              <input
                type="text"
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                placeholder="Optional quotation notes (e.g., Cash on Delivery available)"
                className="w-full px-3 py-1.5 rounded-lg border border-gray-200 bg-white"
              />
              <button
                type="button"
                disabled={submitting}
                onClick={handleSendQuotation}
                className="w-full py-2.5 rounded-xl bg-teal-600 text-white font-bold hover:bg-teal-700 disabled:opacity-50"
              >
                Send Quotation to Patient (₹{grandTotal.toFixed(2)})
              </button>
            </div>

            {/* Clarification or Rejection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-100">
              <div className="space-y-2">
                <input
                  type="text"
                  value={clarifyMsg}
                  onChange={(e) => setClarifyMsg(e.target.value)}
                  placeholder="Clarification message to patient..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200"
                />
                <button
                  type="button"
                  disabled={submitting || clarifyMsg.trim().length < 3}
                  onClick={() => handleReviewAction('NEEDS_CLARIFICATION')}
                  className="w-full py-2 rounded-xl bg-orange-50 text-orange-700 font-bold hover:bg-orange-100 disabled:opacity-50"
                >
                  Request Clarification
                </button>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Reason for rejecting request..."
                  className="w-full px-3 py-2 rounded-xl border border-gray-200"
                />
                <button
                  type="button"
                  disabled={submitting || rejectReason.trim().length < 3}
                  onClick={() => handleReviewAction('REJECT')}
                  className="w-full py-2 rounded-xl bg-red-50 text-red-700 font-bold hover:bg-red-100 disabled:opacity-50"
                >
                  Reject Request
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
