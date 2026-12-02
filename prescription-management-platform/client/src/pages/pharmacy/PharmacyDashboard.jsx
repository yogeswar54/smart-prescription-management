import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { dashboardService } from '../../services/dashboardService'
import { pharmacyOrderService } from '../../services/pharmacyOrderService'
import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import EmptyState from '../../components/common/EmptyState'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'

export default function PharmacyDashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notificationError, setNotificationError] = useState('')

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const [dashRes, notifRes] = await Promise.all([
        dashboardService.getPharmacyDashboard(),
        pharmacyOrderService.getPharmacyNotifications(),
      ])
      const dashboard = dashRes.data?.data
      const nextNotifications = notifRes.data?.data?.notifications
      if (!dashboard?.stats || !Array.isArray(dashboard.recentRequests) || !Array.isArray(nextNotifications)) {
        throw new Error('The pharmacy dashboard returned incomplete data.')
      }
      setData(dashboard)
      setNotifications(nextNotifications)
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load the pharmacy dashboard. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  async function handleMarkRead(id) {
    try {
      await pharmacyOrderService.markPharmacyNotificationRead(id)
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)))
      setNotificationError('')
    } catch (err) {
      setNotificationError(err?.response?.data?.message || 'Could not mark the notification as read.')
    }
  }

  if (loading) return <LoadingState message="Loading pharmacy dashboard..." />
  if (error) return <ErrorState title="Dashboard unavailable" message={error} onRetry={loadDashboard} />

  const stats = data.stats

  const pharmacyName = data?.pharmacyName || user?.name || 'Authorized Pharmacy'
  const accountStatus = data?.accountStatus || user?.accountStatus || 'ACTIVE'
  const recentRequests = data?.recentRequests || []

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <PageHeader
        title={pharmacyName}
        subtitle="Manage incoming prescription requests, medicine inventory, quotations, and deliveries."
        badge={accountStatus === 'ACTIVE' ? 'Verified Partner' : accountStatus}
        badgeColor={accountStatus === 'ACTIVE' ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-700'}
        actions={
          <div className="flex items-center gap-2">
            <Link
              to="/pharmacy/requests"
              className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700"
            >
              View Requests ({stats.pendingRequests})
            </Link>
          </div>
        }
      />

      {/* Real Database Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Requests" value={stats.totalRequests} icon="📊" color="blue" />
        <StatCard title="Pending Requests" value={stats.pendingRequests} icon="📥" color="amber" />
        <StatCard title="Accepted Orders" value={stats.acceptedOrders} icon="✅" color="teal" />
        <StatCard title="Preparing" value={stats.ordersPreparing} icon="⚗️" color="purple" />
        <StatCard title="Out for Delivery" value={stats.outForDelivery} icon="🚚" color="blue" />
        <StatCard title="Delivered Orders" value={stats.deliveredOrders} icon="📦" color="green" />
        <StatCard title="Rejected / Cancelled" value={stats.rejectedOrCancelled} icon="❌" color="red" />
        <StatCard
          title="Inventory Items"
          value={stats.totalInventory}
          icon="💊"
          color="teal"
          subtitle={`${stats.lowStockCount} low/out of stock`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Incoming Requests */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-gray-900">Incoming Prescription Requests</h3>
            <Link to="/pharmacy/requests" className="text-xs font-bold text-teal-600 hover:underline">
              Open Queue →
            </Link>
          </div>

          {recentRequests.length === 0 ? (
            <EmptyState
              icon="📥"
              title="No Pending Requests"
              message="New prescription orders submitted by patients will appear here."
            />
          ) : (
            <div className="divide-y divide-gray-100">
              {recentRequests.map((req) => (
                <div key={req._id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-gray-900">
                      #{req._id.slice(-6).toUpperCase()} — {req.patient?.name || 'Patient'}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {req.items?.length || 0} item(s) • {req.status.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <Link
                    to="/pharmacy/requests"
                    className="px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 font-bold"
                  >
                    Review
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 space-y-4">
          <h3 className="text-sm font-extrabold text-gray-900">Notifications</h3>
          {notificationError && (
            <p role="alert" className="text-xs text-red-700">{notificationError}</p>
          )}
          {notifications.length === 0 ? (
            <EmptyState
              icon="🔔"
              title="No Notifications"
              message="Order updates and patient confirmations will appear here."
            />
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {notifications.slice(0, 10).map((n) => (
                <div
                  key={n._id}
                  className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-2 ${
                    n.isRead ? 'bg-gray-50 border-gray-100' : 'bg-teal-50/60 border-teal-100'
                  }`}
                >
                  <div>
                    <p className="font-bold text-gray-900">{n.title}</p>
                    <p className="text-[11px] text-gray-600">{n.message}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {!n.isRead && (
                    <button
                      onClick={() => handleMarkRead(n._id)}
                      className="text-[10px] font-bold text-teal-700 hover:underline shrink-0"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
