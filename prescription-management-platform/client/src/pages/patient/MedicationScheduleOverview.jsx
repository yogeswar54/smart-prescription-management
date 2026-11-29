import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLanguage } from '../../context/LanguageContext'
import { medicationService } from '../../services/medicationService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'
import EmptyState from '../../components/common/EmptyState'

const STATUS_STYLES = {
  DRAFT: 'bg-gray-100 text-gray-700',
  PENDING_CONFIRMATION: 'bg-yellow-100 text-yellow-800',
  ACTIVE: 'bg-green-100 text-green-800',
  PAUSED: 'bg-orange-100 text-orange-800',
  COMPLETED: 'bg-blue-100 text-blue-800',
  CANCELLED: 'bg-red-100 text-red-700',
  REQUIRES_CLARIFICATION: 'bg-purple-100 text-purple-800',
}

export default function MedicationScheduleOverview() {
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [schedules, setSchedules] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('ALL')

  const loadSchedules = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const params = {}
      if (filter !== 'ALL') params.status = filter
      const res = await medicationService.getMySchedules(params)
      setSchedules(res.data.data.schedules || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load medication schedules.')
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    loadSchedules()
  }, [loadSchedules])

  const statusCounts = schedules.reduce((acc, s) => {
    acc[s.status] = (acc[s.status] || 0) + 1
    return acc
  }, {})

  const filters = ['ALL', 'ACTIVE', 'PENDING_CONFIRMATION', 'DRAFT', 'PAUSED', 'COMPLETED', 'CANCELLED']
  const displayedSchedules = filter === 'ALL'
    ? schedules
    : schedules.filter((s) => s.status === filter)

  if (loading) return <LoadingState message={t('loadingSchedules') || 'Loading medication schedules...'} />
  if (error) return <ErrorState message={error} onRetry={loadSchedules} />

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader
        title={t('medicationSchedule') || 'Medication Schedule'}
        subtitle={t('medicationScheduleSubtitle') || 'Manage your daily medication reminders and schedules.'}
        actions={
          <button
            onClick={() => navigate('/patient/medication-reminders')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
          >
            ⏰ {t('todaysReminders') || "Today's Reminders"}
          </button>
        }
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-xs">
          <p className="text-2xl font-bold text-green-600">{statusCounts.ACTIVE || 0}</p>
          <p className="text-xs text-gray-500 font-medium mt-1">{t('activeSchedules') || 'Active'}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-xs">
          <p className="text-2xl font-bold text-yellow-600">{statusCounts.PENDING_CONFIRMATION || 0}</p>
          <p className="text-xs text-gray-500 font-medium mt-1">{t('pendingConfirmation') || 'Pending'}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-xs">
          <p className="text-2xl font-bold text-orange-600">{statusCounts.PAUSED || 0}</p>
          <p className="text-xs text-gray-500 font-medium mt-1">{t('pausedSchedules') || 'Paused'}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-xs">
          <p className="text-2xl font-bold text-blue-600">{statusCounts.COMPLETED || 0}</p>
          <p className="text-xs text-gray-500 font-medium mt-1">{t('completedSchedules') || 'Completed'}</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        {filters.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              filter === f
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {t(f) || f.replace(/_/g, ' ')} {f !== 'ALL' && statusCounts[f] ? `(${statusCounts[f]})` : ''}
          </button>
        ))}
      </div>

      {/* Schedule List */}
      {displayedSchedules.length === 0 ? (
        <EmptyState
          title={t('noSchedules') || 'No Medication Schedules'}
          subtitle={t('noSchedulesSubtitle') || 'Create a schedule from a verified prescription to get started.'}
          icon="📋"
        />
      ) : (
        <div className="space-y-3">
          {displayedSchedules.map((schedule) => (
            <div
              key={schedule._id}
              onClick={() => navigate(`/patient/medication-schedule/${schedule._id}`)}
              className="bg-white border border-gray-200 rounded-xl p-4 hover:shadow-md transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="text-sm font-bold text-gray-900">
                      💊 {schedule.medicineName}
                    </h3>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_STYLES[schedule.status] || 'bg-gray-100'}`}>
                      {t(schedule.status) || schedule.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-gray-500">
                    {schedule.strength && <span>{t('strength') || 'Strength'}: {schedule.strength}</span>}
                    <span>{t('dosage') || 'Dosage'}: {schedule.prescribedDosage}</span>
                    <span>{t('frequency') || 'Frequency'}: {schedule.frequency}</span>
                    {schedule.patientReminderTimes?.length > 0 && (
                      <span>🔔 {schedule.patientReminderTimes.join(', ')}</span>
                    )}
                  </div>
                  <div className="flex gap-4 text-[10px] text-gray-400 mt-1">
                    <span>{t('startDate') || 'Start'}: {new Date(schedule.startDate).toLocaleDateString('en-IN')}</span>
                    {schedule.endDate && (
                      <span>{t('endDate') || 'End'}: {new Date(schedule.endDate).toLocaleDateString('en-IN')}</span>
                    )}
                  </div>
                </div>
                <span className="text-gray-300 text-lg">›</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
