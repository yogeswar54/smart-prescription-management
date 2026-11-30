import { useState, useEffect, useCallback } from 'react'
import { pharmacyOrderService } from '../../services/pharmacyOrderService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

export default function PharmacyDelivery() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingOrder, setEditingOrder] = useState(null)
  const [deliveryForm, setDeliveryForm] = useState({
    deliveryPartnerName: '',
    deliveryPartnerPhone: '',
    trackingReference: '',
    estimatedDelivery: '',
    deliveryNotes: '',
  })
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const loadDeliveryOrders = useCallback(async () => {
    try {
      setLoading(true)
      const res = await pharmacyOrderService.getPharmacyOrders({ category: 'active' })
      const all = res.data?.data?.orders || []
      setOrders(
        all.filter((o) =>
          ['ACCEPTED', 'PREPARING', 'READY_FOR_DISPATCH', 'OUT_FOR_DELIVERY'].includes(o.status)
        )
      )
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load delivery queue.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDeliveryOrders()
  }, [loadDeliveryOrders])

  function openDeliveryModal(order) {
    setEditingOrder(order)
    setDeliveryForm({
      deliveryPartnerName: order.deliveryDetails?.deliveryPartnerName || '',
      deliveryPartnerPhone: order.deliveryDetails?.deliveryPartnerPhone || '',
      trackingReference: order.deliveryDetails?.trackingReference || '',
      estimatedDelivery: order.deliveryDetails?.estimatedDelivery
        ? order.deliveryDetails.estimatedDelivery.slice(0, 10)
        : '',
      deliveryNotes: order.deliveryDetails?.deliveryNotes || '',
    })
  }

  async function handleSaveDelivery(e) {
    e.preventDefault()
    if (!editingOrder) return
    try {
      setError('')
      await pharmacyOrderService.updateDelivery(editingOrder._id, {
        ...deliveryForm,
        estimatedDelivery: deliveryForm.estimatedDelivery || null,
      })
      setFeedback('Delivery partner and tracking details saved.')
      setEditingOrder(null)
      await loadDeliveryOrders()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update delivery details.')
    }
  }

  async function handleStatusStep(orderId, status) {
    try {
      setError('')
      await pharmacyOrderService.updateOrderStatus(orderId, {
        status,
        paymentStatus: status === 'DELIVERED' ? 'PAID' : undefined,
      })
      setFeedback(`Order updated to ${status.replace(/_/g, ' ')}.`)
      await loadDeliveryOrders()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update delivery status.')
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="Delivery Management"
        subtitle="Assign delivery partner details, add tracking references, and update manual dispatch progress."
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
        <LoadingState message="Loading delivery queue..." />
      ) : orders.length === 0 ? (
        <EmptyState
          icon="🚚"
          title="No Orders Pending Delivery"
          message="Confirmed orders ready for preparation and dispatch will appear here."
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order._id}
              className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-gray-900">Order #{order._id.slice(-6).toUpperCase()}</span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700">
                    {order.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-gray-700 font-semibold">
                  {order.patient?.name} • {order.deliveryAddress?.fullAddress}{' '}
                  {order.deliveryAddress?.pinCode ? `(${order.deliveryAddress.pinCode})` : ''}
                </p>
                {order.deliveryDetails?.deliveryPartnerName && (
                  <p className="text-[11px] text-gray-500">
                    Partner: {order.deliveryDetails.deliveryPartnerName}{' '}
                    {order.deliveryDetails.trackingReference ? `• Ref: ${order.deliveryDetails.trackingReference}` : ''}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => openDeliveryModal(order)}
                  className="px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
                >
                  Edit Delivery Info
                </button>
                {order.status === 'READY_FOR_DISPATCH' && (
                  <button
                    onClick={() => handleStatusStep(order._id, 'OUT_FOR_DELIVERY')}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-700"
                  >
                    Mark Out for Delivery
                  </button>
                )}
                {order.status === 'OUT_FOR_DELIVERY' && (
                  <button
                    onClick={() => handleStatusStep(order._id, 'DELIVERED')}
                    className="px-3.5 py-2 rounded-xl bg-green-600 text-white text-xs font-bold hover:bg-green-700"
                  >
                    Mark Delivered (COD Paid)
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDelivery}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900">
                Delivery Info — #{editingOrder._id.slice(-6).toUpperCase()}
              </h3>
              <button type="button" onClick={() => setEditingOrder(null)} className="text-gray-400 font-bold">
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Delivery Partner Name</label>
                <input
                  type="text"
                  value={deliveryForm.deliveryPartnerName}
                  onChange={(e) => setDeliveryForm({ ...deliveryForm, deliveryPartnerName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Delivery Contact Phone</label>
                <input
                  type="text"
                  value={deliveryForm.deliveryPartnerPhone}
                  onChange={(e) => setDeliveryForm({ ...deliveryForm, deliveryPartnerPhone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Tracking Reference</label>
                <input
                  type="text"
                  value={deliveryForm.trackingReference}
                  onChange={(e) => setDeliveryForm({ ...deliveryForm, trackingReference: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Estimated Delivery Date</label>
                <input
                  type="date"
                  value={deliveryForm.estimatedDelivery}
                  onChange={(e) => setDeliveryForm({ ...deliveryForm, estimatedDelivery: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Delivery Notes</label>
                <textarea
                  rows={2}
                  value={deliveryForm.deliveryNotes}
                  onChange={(e) => setDeliveryForm({ ...deliveryForm, deliveryNotes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 font-bold text-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-teal-600 text-white font-bold hover:bg-teal-700"
              >
                Save Delivery Info
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
