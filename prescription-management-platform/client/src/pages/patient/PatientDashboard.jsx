import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { dashboardService } from '../../services/dashboardService'
import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import EmptyState from '../../components/common/EmptyState'
import ErrorState from '../../components/common/ErrorState'
import LoadingState from '../../components/common/LoadingState'

export default function PatientDashboard() {
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const res = await dashboardService.getPatientDashboard()
      const dashboard = res.data?.data
      if (
        !dashboard?.stats ||
        !Array.isArray(dashboard.recentPrescriptions) ||
        !Array.isArray(dashboard.todaySchedule)
      ) {
        throw new Error('The patient dashboard returned incomplete data.')
      }
      setData(dashboard)
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load your dashboard. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  if (loading) return <LoadingState message="Loading your dashboard..." />
  if (error) {
    return <ErrorState title="Dashboard unavailable" message={error} onRetry={loadDashboard} />
  }

  const stats = data.stats
  const recentPrescriptions = data.recentPrescriptions
  const todaySchedule = data.todaySchedule

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* 1. Welcome Section */}
      <PageHeader
        title={`Welcome back, ${user?.name || 'Patient'}!`}
        subtitle="Manage your prescriptions and medication routine in one place."
        badge={user?.preferredLanguage ? `Language: ${user.preferredLanguage.toUpperCase()}` : 'Patient Portal'}
        actions={
          <Link
            to="/patient/prescriptions/upload"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition inline-flex items-center gap-1.5"
          >
            <span>+</span> Upload Prescription
          </Link>
        }
      />

      {/* 2. Health & Safety Notice */}
      <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 text-amber-900 text-xs sm:text-sm flex items-start gap-3 shadow-2xs">
        <span className="text-xl shrink-0 mt-0.5">🛡️</span>
        <div>
          <h4 className="font-bold text-amber-950">Healthcare Safety Notice</h4>
          <p className="mt-0.5 text-amber-800 leading-relaxed text-xs">
            MediScript AI assists you in organizing doctor-approved instructions only. It never
            diagnoses illnesses, invents medication instructions, or modifies a doctor's prescribed dosage.
          </p>
        </div>
      </div>

      {/* 3. Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <StatCard
          title="Total Prescriptions"
          value={stats.totalPrescriptions}
          icon="📄"
          color="blue"
          badge="Verified Record"
          badgeColor="bg-blue-50 text-blue-700"
          subtitle="On file"
          loading={loading}
        />
        <StatCard
          title="Active Medications"
          value={stats.activeMedications}
          icon="💊"
          color="teal"
          badge="In Schedule"
          badgeColor="bg-teal-50 text-teal-700"
          subtitle="Currently active"
          loading={loading}
        />
        <StatCard
          title="Today's Reminders"
          value={stats.todayReminders}
          icon="⏰"
          color="amber"
          subtitle="Scheduled today"
          loading={loading}
        />
        <StatCard
          title="Completed Reminders"
          value={stats.completedReminders}
          icon="✅"
          color="gray"
          subtitle="Confirmed taken"
          loading={loading}
        />
      </div>

      {/* 4. Main Dashboard Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Recent Prescriptions & Today's Schedule */}
        <div className="lg:col-span-2 space-y-8">
          {/* Recent Prescriptions */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-gray-900">Recent Prescriptions</h3>
                <p className="text-xs text-gray-500">Your latest uploaded medical prescriptions</p>
              </div>
              <Link
                to="/patient/prescriptions"
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                View all →
              </Link>
            </div>

            {recentPrescriptions.length === 0 ? (
              <EmptyState
                icon="📄"
                title="No prescriptions uploaded yet"
                description="Upload your doctor's handwritten or printed prescription to extract medicines and receive guidance in your language."
                actionLabel="Upload Prescription"
                onAction={() => (window.location.href = '/patient/prescriptions/upload')}
              />
            ) : (
              <div className="divide-y divide-gray-100">
                {recentPrescriptions.map((rx) => (
                  <Link
                    key={rx.id}
                    to={`/patient/prescriptions/${rx.id}`}
                    className="py-3.5 flex justify-between items-center hover:bg-gray-50/80 px-2 rounded-xl transition block"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-gray-900">{rx.doctorName || 'Prescription Document'}</h4>
                      <p className="text-[11px] text-gray-500">{rx.clinicOrHospital || 'Uploaded file'}</p>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold">
                      {rx.status || 'UPLOADED'}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Today's Medication Schedule */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-gray-900">Today's Medication Schedule</h3>
                <p className="text-xs text-gray-500">Scheduled dosage reminders for your routine</p>
              </div>
              <Link
                to="/patient/medications"
                className="text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                Full schedule →
              </Link>
            </div>

            {todaySchedule.length === 0 ? (
              <EmptyState
                icon="⏰"
                title="No medication reminders scheduled"
                description="Once a prescription is processed and confirmed, your daily dosage reminders will appear here."
              />
            ) : (
              <div className="space-y-2">
                {todaySchedule.map((item, idx) => (
                  <div key={idx} className="p-3 bg-gray-50 rounded-xl flex justify-between items-center text-xs">
                    <span>{item.name}</span>
                    <span className="text-gray-500">{item.time}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Quick Actions & Caregiver Support */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-3">
            <h3 className="text-base font-bold text-gray-900 mb-2">Quick Actions</h3>
            <div className="grid grid-cols-1 gap-2.5">
              <Link
                to="/patient/prescriptions/upload"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50/50 transition text-xs font-semibold text-gray-700 hover:text-blue-700"
              >
                <span className="text-lg">📄</span>
                <span>Upload Prescription</span>
              </Link>
              <Link
                to="/patient/medications"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-teal-200 hover:bg-teal-50/50 transition text-xs font-semibold text-gray-700 hover:text-teal-700"
              >
                <span className="text-lg">⏰</span>
                <span>View Medication Schedule</span>
              </Link>
              <Link
                to="/patient/history"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-purple-200 hover:bg-purple-50/50 transition text-xs font-semibold text-gray-700 hover:text-purple-700"
              >
                <span className="text-lg">📜</span>
                <span>View Medication History</span>
              </Link>
              <Link
                to="/patient/orders"
                className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-indigo-200 hover:bg-indigo-50/50 transition text-xs font-semibold text-gray-700 hover:text-indigo-700"
              >
                <span className="text-lg">💊</span>
                <span>Find Pharmacy</span>
              </Link>
            </div>
          </div>

          {/* Guardian Escrow Notice */}
          <div className="bg-gradient-to-br from-indigo-50/70 to-blue-50/70 rounded-2xl border border-indigo-100 p-5 space-y-2.5">
            <h4 className="text-xs font-bold text-indigo-900 uppercase tracking-wider flex items-center gap-1.5">
              <span>🛡️</span> Guardian Protection Linked
            </h4>
            <p className="text-xs text-indigo-800 leading-relaxed">
              If 3 medication reminders are left unconfirmed consecutively, MediScript AI will notify your designated caregiver with your prior consent.
            </p>
            <Link
              to="/patient/guardian"
              className="inline-block text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              Configure caregiver settings →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
