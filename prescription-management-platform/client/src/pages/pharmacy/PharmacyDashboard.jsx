import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { dashboardService } from '../../services/dashboardService'
import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import EmptyState from '../../components/common/EmptyState'

export default function PharmacyDashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadDashboard() {
      try {
        setLoading(true)
        const res = await dashboardService.getPharmacyDashboard()
        setData(res.data.data)
      } catch (err) {
        console.warn('Pharmacy dashboard API fallback to default empty state:', err.message)
        setData({
          pharmacyName: user?.name || 'Authorized Pharmacy',
          accountStatus: user?.accountStatus || 'ACTIVE',
          stats: {
            newRequests: 0,
            activeOrders: 0,
            ordersPreparing: 0,
            deliveredOrders: 0,
          },
          recentRequests: [],
          recentOrders: [],
        })
      } finally {
        setLoading(false)
      }
    }
    loadDashboard()
  }, [user])

  const stats = data?.stats || {
    newRequests: 0,
    activeOrders: 0,
    ordersPreparing: 0,
    deliveredOrders: 0,
  }

  const pharmacyName = data?.pharmacyName || user?.name || 'Authorized Pharmacy'
  const accountStatus = data?.accountStatus || user?.accountStatus || 'ACTIVE'

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* 1. Welcome Section */}
      <PageHeader
        title={pharmacyName}
        subtitle="Manage incoming digital prescriptions, verify medicine availability, and fulfill customer orders."
        badge={accountStatus === 'ACTIVE' ? 'Verified Partner' : accountStatus}
        badgeColor={accountStatus === 'ACTIVE' ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-700'}
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">Account Status:</span>
            <span
              className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase ${
                accountStatus === 'ACTIVE'
                  ? 'bg-green-100 text-green-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {accountStatus}
            </span>
          </div>
        }
      />

      {/* 2. Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <StatCard
          title="New Requests"
          value={stats.newRequests}
          icon="📥"
          color="blue"
          subtitle="Awaiting review"
          loading={loading}
        />
        <StatCard
          title="Active Orders"
          value={stats.activeOrders}
          icon="📦"
          color="teal"
          subtitle="In fulfilment"
          loading={loading}
        />
        <StatCard
          title="Orders Preparing"
          value={stats.ordersPreparing}
          icon="⏳"
          color="amber"
          subtitle="Packing & verification"
          loading={loading}
        />
        <StatCard
          title="Delivered Orders"
          value={stats.deliveredOrders}
          icon="✅"
          color="purple"
          subtitle="Successfully fulfilled"
          loading={loading}
        />
      </div>

      {/* 3. Main Operational Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Recent Requests & Recent Orders */}
        <div className="lg:col-span-2 space-y-8">
          {/* Recent Prescription Requests */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-gray-900">Recent Requests</h3>
                <p className="text-xs text-gray-500">Digital prescription fulfilment requests from patients</p>
              </div>
              <Link
                to="/pharmacy/requests"
                className="text-xs font-semibold text-teal-600 hover:text-teal-700"
              >
                View all →
              </Link>
            </div>

            <EmptyState
              icon="📥"
              title="No new prescription requests"
              description="When patients forward verified prescriptions to your pharmacy for dispensing, they will appear in this incoming queue."
            />
          </div>

          {/* Recent Orders */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-gray-900">Recent Orders</h3>
                <p className="text-xs text-gray-500">Track medication dispenses and deliveries</p>
              </div>
              <Link
                to="/pharmacy/orders"
                className="text-xs font-semibold text-teal-600 hover:text-teal-700"
              >
                Manage orders →
              </Link>
            </div>

            <EmptyState
              icon="📦"
              title="No orders available"
              description="Active medication orders currently in preparation or dispatch will be tracked here in Phase 5."
            />
          </div>
        </div>

        {/* Right Column: Quick Actions & Pharmacy Compliance */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-3">
            <h3 className="text-base font-bold text-gray-900 mb-2">Quick Actions</h3>
            <div className="grid grid-cols-1 gap-2.5">
              <Link
                to="/pharmacy/requests"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-teal-200 hover:bg-teal-50/50 transition text-xs font-semibold text-gray-700 hover:text-teal-700"
              >
                <span className="text-lg">📥</span>
                <span>View Requests</span>
              </Link>
              <Link
                to="/pharmacy/orders"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50/50 transition text-xs font-semibold text-gray-700 hover:text-blue-700"
              >
                <span className="text-lg">📦</span>
                <span>Manage Orders</span>
              </Link>
              <Link
                to="/pharmacy/availability"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-purple-200 hover:bg-purple-50/50 transition text-xs font-semibold text-gray-700 hover:text-purple-700"
              >
                <span className="text-lg">💊</span>
                <span>Update Medicine Availability</span>
              </Link>
              <Link
                to="/pharmacy/profile"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-indigo-200 hover:bg-indigo-50/50 transition text-xs font-semibold text-gray-700 hover:text-indigo-700"
              >
                <span className="text-lg">🏥</span>
                <span>Edit Pharmacy Profile</span>
              </Link>
            </div>
          </div>

          {/* Pharmacy Compliance Banner */}
          <div className="bg-teal-50/70 rounded-2xl border border-teal-100 p-5 space-y-2">
            <h4 className="text-xs font-bold text-teal-900 uppercase tracking-wider flex items-center gap-1.5">
              <span>🛡️</span> Dispensation Protocol
            </h4>
            <p className="text-xs text-teal-800 leading-relaxed">
              All prescription dispensations must match verified medical instructions. Pharmacists are authorized to flag drug interactions or dosage anomalies before fulfillment.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
