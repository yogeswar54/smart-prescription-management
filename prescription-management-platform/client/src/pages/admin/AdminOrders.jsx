import { useState, useEffect, useCallback } from 'react'
import { pharmacyOrderService } from '../../services/pharmacyOrderService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

const ORDER_STATUSES = [
  'REQUEST_SUBMITTED',
  'AWAITING_PHARMACY_CONFIRMATION',
  'NEEDS_CLARIFICATION',
  'QUOTATION_SENT',
  'AWAITING_PATIENT_CONFIRMATION',
  'ACCEPTED',
  'PREPARING',
  'READY_FOR_DISPATCH',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'REJECTED',
  'CANCELLED',
]

export default function AdminOrders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [error, setError] = useState('')

  const loadOrders = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const params = {}
      if (statusFilter) params.status = statusFilter
      if (search.trim()) params.search = search.trim()
      const res = await pharmacyOrderService.adminListOrders(params)
      setOrders(res.data?.data?.orders || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load orders.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, search])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  async function handleViewDetail(id) {
    try {
      const res = await pharmacyOrderService.adminGetOrder(id)
      setSelectedOrder(res.data?.data?.order || null)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load order details.')
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="Platform Order Monitoring"
        subtitle="Monitor medicine order lifecycles, status histories, and delivery operations across verified pharmacies."
      />

      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by Order ID, patient, or pharmacy..."
          className="sm:col-span-2 px-3.5 py-2 rounded-xl border border-gray-200 text-xs outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-gray-200 text-xs outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingState message="Loading platform orders..." />
      ) : orders.length === 0 ? (
        <EmptyState
          icon="📋"
          title="No Orders Found"
          message="No pharmacy orders match the selected filters."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-[10px] uppercase text-gray-500 font-bold">
              <tr>
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Pharmacy</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Total (COD)</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.map((o) => (
                <tr key={o._id} className="hover:bg-gray-50/50">
                  <td className="px-4 py-3 font-bold text-gray-900">#{o._id.slice(-6).toUpperCase()}</td>
                  <td className="px-4 py-3 text-gray-700">{o.patient?.name || '—'}</td>
                  <td className="px-4 py-3 text-gray-700">{o.pharmacyName || '—'}</td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">
                      {o.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-gray-800">
                    {o.quotation?.totalAmount ? `₹${o.quotation.totalAmount}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{new Date(o.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleViewDetail(o._id)}
                      className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-[11px]"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-extrabold text-gray-900">
                  Operational Order #{selectedOrder._id.slice(-6).toUpperCase()}
                </h3>
                <p className="text-xs text-gray-500">Status: {selectedOrder.status.replace(/_/g, ' ')}</p>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-gray-400 hover:text-gray-700 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-gray-50 text-xs space-y-1">
              <p><strong>Patient:</strong> {selectedOrder.patient?.name} ({selectedOrder.patient?.email})</p>
              <p><strong>Pharmacy:</strong> {selectedOrder.pharmacyProfile?.pharmacyName || selectedOrder.pharmacy?.name}</p>
              <p><strong>Payment:</strong> {selectedOrder.paymentMethod} ({selectedOrder.paymentStatus})</p>
              {selectedOrder.quotation?.totalAmount > 0 && (
                <p><strong>Quoted Total:</strong> ₹{selectedOrder.quotation.totalAmount}</p>
              )}
            </div>

            <div>
              <h4 className="text-xs font-bold text-gray-700 uppercase mb-2">Status History</h4>
              <div className="space-y-2 border-l-2 border-blue-100 pl-3">
                {(selectedOrder.statusHistory || []).map((h, i) => (
                  <div key={i} className="text-xs">
                    <p className="font-bold text-gray-800">
                      {h.previousStatus ? `${h.previousStatus} → ` : ''}{h.newStatus}
                    </p>
                    {h.reason && <p className="text-[11px] text-gray-600">{h.reason}</p>}
                    <p className="text-[10px] text-gray-400">
                      {h.updatedBy?.name ? `${h.updatedBy.name} (${h.updatedBy.role}) • ` : ''}
                      {new Date(h.timestamp).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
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
