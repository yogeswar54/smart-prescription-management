import { useState, useEffect, useCallback } from 'react'
import { pharmacyOrderService } from '../../services/pharmacyOrderService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

const NEXT_STATUS = {
  ACCEPTED: 'PREPARING',
  PREPARING: 'READY_FOR_DISPATCH',
  READY_FOR_DISPATCH: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
}

export default function PharmacyOrders() {
  const [tab, setTab] = useState('active')
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true)
      const res = await pharmacyOrderService.getPharmacyOrders({ category: tab })
      setOrders(res.data?.data?.orders || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load orders.')
    } finally {
      setLoading(false)
    }
  }, [tab])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  async function handleAdvanceStatus(orderId, nextStatus) {
    try {
      setError('')
      setFeedback('')
      await pharmacyOrderService.updateOrderStatus(orderId, {
        status: nextStatus,
        paymentStatus: nextStatus === 'DELIVERED' ? 'PAID' : undefined,
      })
      setFeedback(`Order status updated to ${nextStatus.replace(/_/g, ' ')}.`)
      await loadOrders()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status.')
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="Pharmacy Orders & History"
        subtitle="Manage accepted orders, preparation stages, and completed order history."
        actions={
          <div className="flex bg-gray-100 p-1 rounded-xl">
            <button
              onClick={() => setTab('active')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                tab === 'active' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600'
              }`}
            >
              Active Orders
            </button>
            <button
              onClick={() => setTab('history')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                tab === 'history' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-600'
              }`}
            >
              Order History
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
        <LoadingState message="Loading pharmacy orders..." />
      ) : orders.length === 0 ? (
        <EmptyState
          icon="📦"
          title={tab === 'active' ? 'No Active Orders' : 'No Order History Yet'}
          message={
            tab === 'active'
              ? 'Orders with sent quotations or confirmed by patients will appear here.'
              : 'Delivered, rejected, and cancelled orders will appear here.'
          }
        />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const nextStatus = NEXT_STATUS[order.status]
            return (
              <div
                key={order._id}
                className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-gray-900">
                      Order #{order._id.slice(-6).toUpperCase()}
                    </span>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700">
                      {order.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-gray-700">
                    Patient: {order.patient?.name || 'Patient'} • Total: ₹{order.quotation?.totalAmount || 0} ({order.paymentMethod})
                  </p>
                  <p className="text-[11px] text-gray-500">
                    {order.items?.map((i) => `${i.medicineName} (${i.confirmedQuantity ?? i.requestedQuantity})`).join(', ')}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {nextStatus && (
                    <button
                      onClick={() => handleAdvanceStatus(order._id, nextStatus)}
                      className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700"
                    >
                      Mark {nextStatus.replace(/_/g, ' ')}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
