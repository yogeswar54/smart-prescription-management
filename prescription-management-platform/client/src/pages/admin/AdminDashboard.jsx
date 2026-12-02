import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { dashboardService } from '../../services/dashboardService'
import { checkBackendHealth, checkAiServiceHealth } from '../../services/healthService'
import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import EmptyState from '../../components/common/EmptyState'
import ErrorState from '../../components/common/ErrorState'
import LoadingState from '../../components/common/LoadingState'

export default function AdminDashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [serviceHealth, setServiceHealth] = useState(null)
  const [healthError, setHealthError] = useState('')
  const [actionMessage, setActionMessage] = useState('')

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const res = await dashboardService.getAdminDashboard()
      const dashboard = res.data?.data
      if (
        !dashboard?.stats ||
        !Array.isArray(dashboard.recentUsers) ||
        !Array.isArray(dashboard.pendingPharmacies)
      ) {
        throw new Error('The admin dashboard returned incomplete data.')
      }
      setData(dashboard)

      try {
        const [backend, ai] = await Promise.all([checkBackendHealth(), checkAiServiceHealth()])
        setServiceHealth({ backend, ai })
        setHealthError('')
      } catch {
        setServiceHealth(null)
        setHealthError('Service health could not be checked.')
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load the admin dashboard. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  async function handleApprovePharmacy(id) {
    try {
      await dashboardService.approvePharmacy(id)
      setActionMessage('Pharmacy approved successfully.')
      setTimeout(() => setActionMessage(''), 4000)
      loadDashboard()
    } catch (err) {
      alert(err?.response?.data?.message || 'Error approving pharmacy')
    }
  }

  if (loading) return <LoadingState message="Loading admin dashboard..." />
  if (error) return <ErrorState title="Dashboard unavailable" message={error} onRetry={loadDashboard} />

  const stats = data.stats
  const recentUsers = data.recentUsers
  const pendingPharmacies = data.pendingPharmacies

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* 1. Welcome Section */}
      <PageHeader
        title={`Admin Console • ${user?.name || 'Administrator'}`}
        subtitle="System oversight, pharmacy account approvals, and platform health monitoring."
        badge="Superuser Access"
        badgeColor="bg-purple-100 text-purple-800"
      />

      {/* Action Notification */}
      {actionMessage && (
        <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 text-green-800 text-xs font-semibold flex items-center justify-between">
          <span>✓ {actionMessage}</span>
          <button onClick={() => setActionMessage('')} className="text-green-600 hover:text-green-800">
            ✕
          </button>
        </div>
      )}

      {/* 2. Privacy & Minimum-Necessary Compliance Banner */}
      <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-200/80 text-indigo-950 text-xs sm:text-sm flex items-start gap-3 shadow-2xs">
        <span className="text-xl shrink-0 mt-0.5">🔒</span>
        <div>
          <h4 className="font-bold">Healthcare Privacy & Data Isolation Principle</h4>
          <p className="mt-0.5 text-indigo-800 leading-relaxed text-xs">
            In compliance with healthcare confidentiality regulations, the administrator console
            provides administrative and account metrics only. Administrators are never granted
            unrestricted access to patient prescription contents, medical images, or diagnosis notes.
          </p>
        </div>
      </div>

      {/* 3. Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
        <StatCard
          title="Total Users"
          value={stats.totalUsers}
          icon="👥"
          color="blue"
          subtitle="System-wide accounts"
          loading={loading}
        />
        <StatCard
          title="Registered Patients"
          value={stats.registeredPatients}
          icon="🩺"
          color="teal"
          subtitle="Patient profiles"
          loading={loading}
        />
        <StatCard
          title="Registered Pharmacies"
          value={stats.registeredPharmacies}
          icon="🏥"
          color="purple"
          subtitle="Pharmacy partners"
          loading={loading}
        />
        <StatCard
          title="Registered Doctors"
          value={stats.registeredDoctors}
          icon="🩺"
          color="teal"
          subtitle="Medical practitioners"
          loading={loading}
        />
        <StatCard
          title="Pending Approvals"
          value={stats.pendingApprovals}
          icon="⏳"
          color="amber"
          badge={stats.pendingApprovals > 0 ? 'Action Needed' : 'Cleared'}
          badgeColor={stats.pendingApprovals > 0 ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}
          subtitle={`${stats.pendingDoctorApprovals} doctors; ${stats.pendingApprovals - stats.pendingDoctorApprovals} pharmacies`}
          loading={loading}
        />
      </div>

      {/* 4. Main Operational Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Pending Approvals & Recent Users */}
        <div className="lg:col-span-2 space-y-8">
          {/* Pending Pharmacy Approvals */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-gray-900">Pending Pharmacy Approvals</h3>
                <p className="text-xs text-gray-500">Verify licensing and grant operational portal access</p>
              </div>
              <Link to="/admin/pharmacies" className="text-xs font-semibold text-purple-600 hover:text-purple-700">
                All pharmacies →
              </Link>
            </div>

            {pendingPharmacies.length === 0 ? (
              <EmptyState
                icon="✅"
                title="No pending pharmacy approvals"
                description="All registered pharmacy accounts have been verified and processed."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 uppercase font-semibold">
                    <tr>
                      <th className="px-4 py-3">Pharmacy</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {pendingPharmacies.map((pharm) => (
                      <tr key={pharm.id} className="hover:bg-gray-50/60 transition">
                        <td className="px-4 py-3 font-semibold text-gray-900">
                          {pharm.pharmacyName || pharm.name}
                          <span className="block text-[11px] text-gray-400 font-normal">{pharm.address}</span>
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {pharm.email}
                          <span className="block text-[11px] text-gray-400">{pharm.phone || 'No phone'}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">
                            {pharm.accountStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => handleApprovePharmacy(pharm.id)}
                            className="px-3 py-1 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-semibold transition"
                          >
                            Approve
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent User Registrations */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-gray-900">Recent User Registrations</h3>
                <p className="text-xs text-gray-500">Latest accounts across all roles</p>
              </div>
              <Link to="/admin/users" className="text-xs font-semibold text-purple-600 hover:text-purple-700">
                View all users →
              </Link>
            </div>

            {recentUsers.length === 0 ? (
              <EmptyState
                icon="👥"
                title="No user registrations recorded"
                description="When new patients or pharmacies register, their account summaries will appear here."
              />
            ) : (
              <div className="divide-y divide-gray-100">
                {recentUsers.map((u) => (
                  <div key={u.id} className="py-3 flex justify-between items-center text-xs">
                    <div>
                      <span className="font-bold text-gray-900">{u.name}</span>
                      <span className="text-gray-400 text-[11px] block">{u.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] px-2 py-0.5 rounded-md font-semibold bg-gray-100 text-gray-700 uppercase">
                        {u.role}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-md font-semibold ${
                          u.accountStatus === 'ACTIVE'
                            ? 'bg-green-50 text-green-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {u.accountStatus}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Quick Actions & Recent System Activity */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-3">
            <h3 className="text-base font-bold text-gray-900 mb-2">Quick Actions</h3>
            <div className="grid grid-cols-1 gap-2.5">
              <Link
                to="/admin/users"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50/50 transition text-xs font-semibold text-gray-700 hover:text-blue-700"
              >
                <span className="text-lg">👥</span>
                <span>Manage Users</span>
              </Link>
              <Link
                to="/admin/pharmacies"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-purple-200 hover:bg-purple-50/50 transition text-xs font-semibold text-gray-700 hover:text-purple-700"
              >
                <span className="text-lg">🏥</span>
                <span>Review Pharmacies</span>
              </Link>
              <Link
                to="/admin/orders"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-teal-200 hover:bg-teal-50/50 transition text-xs font-semibold text-gray-700 hover:text-teal-700"
              >
                <span className="text-lg">📋</span>
                <span>Monitor Orders</span>
              </Link>
              <Link
                to="/admin/analytics"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-amber-200 hover:bg-amber-50/50 transition text-xs font-semibold text-gray-700 hover:text-amber-700"
              >
                <span className="text-lg">📈</span>
                <span>View System Reports</span>
              </Link>
            </div>
          </div>

          {/* Live Service Health */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-3">
            <h3 className="text-base font-bold text-gray-900 mb-1">Service Health</h3>
            <p className="text-xs text-gray-500 mb-3">Live health-check results</p>
            {healthError && <p role="alert" className="text-xs text-red-700">{healthError}</p>}
            <div className="space-y-2 text-xs">
              {[
                {
                  label: 'Express API',
                  value: serviceHealth?.backend?.status === 'running' ? 'Healthy' : 'Unavailable',
                  healthy: serviceHealth?.backend?.status === 'running',
                },
                {
                  label: 'MongoDB',
                  value: serviceHealth?.backend?.database?.status || 'Unknown',
                  healthy: serviceHealth?.backend?.database?.connected === true,
                },
                {
                  label: 'FastAPI AI service',
                  value: serviceHealth?.ai?.aiService?.reachable ? 'Available' : 'Unavailable',
                  healthy: serviceHealth?.ai?.aiService?.reachable === true,
                },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50">
                  <span className="text-gray-700 font-medium">{item.label}</span>
                  <span className={`font-bold ${item.healthy ? 'text-green-600' : 'text-red-600'}`}>
                    ● {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
