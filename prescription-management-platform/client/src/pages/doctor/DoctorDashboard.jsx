import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'
import { doctorService } from '../../services/doctorService'
import PageHeader from '../../components/common/PageHeader'
import StatCard from '../../components/common/StatCard'
import EmptyState from '../../components/common/EmptyState'
import ErrorState from '../../components/common/ErrorState'
import LoadingState from '../../components/common/LoadingState'

export default function DoctorDashboard() {
  const { user } = useAuth()
  const { t } = useLanguage()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const res = await doctorService.getDashboard()
      const dashboard = res.data?.data
      if (!dashboard?.stats || !Array.isArray(dashboard.recentConsultations)) {
        throw new Error('The doctor dashboard returned incomplete data.')
      }
      setData(dashboard)
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load doctor dashboard.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  if (loading) return <LoadingState message={t('loadingDoctorDashboard') || 'Loading doctor dashboard...'} />
  if (error) {
    return <ErrorState title="Dashboard unavailable" message={error} onRetry={loadDashboard} />
  }

  const stats = data.stats
  const recent = data.recentConsultations

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t('doctorWelcome') || 'Welcome'}, Dr. ${user?.name || ''}`}
        subtitle={t('doctorDashboardSubtitle') || 'Review incoming patient consultation requests and issue verified prescriptions.'}
        badge={t('approvedDoctor') || 'Approved Practitioner'}
        badgeColor="bg-teal-50 text-teal-700"
        actions={
          <Link
            to="/doctor/prescriptions"
            className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition"
          >
            + {t('createPrescription') || 'Create Prescription'}
          </Link>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title={t('totalConsultations') || 'Total Requests'} value={stats.totalConsultations} icon="📋" color="blue" loading={loading} />
        <StatCard title={t('pendingConsultations') || 'Pending Requests'} value={stats.pendingRequests} icon="⏳" color="amber" loading={loading} />
        <StatCard title={t('acceptedConsultations') || 'Accepted / Active'} value={stats.acceptedConsultations} icon="✅" color="teal" loading={loading} />
        <StatCard title={t('completedConsultations') || 'Completed'} value={stats.completedConsultations} icon="🏁" color="gray" loading={loading} />
        <StatCard title={t('totalPatientsConsulted') || 'Patients Consulted'} value={stats.totalPatientsConsulted} icon="👥" color="blue" loading={loading} />
      </div>

      <div className="bg-white border border-gray-200 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-gray-900">{t('recentConsultations') || 'Recent Consultation Requests'}</h3>
          <Link to="/doctor/consultations" className="text-xs font-semibold text-blue-600 hover:underline">
            View All →
          </Link>
        </div>

        {recent.length === 0 ? (
          <EmptyState
            icon="🩺"
            title={t('noConsultationsYet') || 'No consultation requests yet'}
            subtitle={t('noConsultationsDoctorSub') || 'Patient consultation requests will appear here once submitted.'}
          />
        ) : (
          <div className="space-y-3">
            {recent.map((c) => (
              <div key={c._id} className="border border-gray-100 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-gray-900">{c.patient?.name || 'Patient'}</p>
                  <p className="text-xs text-gray-600 line-clamp-1 mt-0.5">{c.symptoms}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    {c.preferredMode} · {new Date(c.createdAt).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 self-start sm:self-center">
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
