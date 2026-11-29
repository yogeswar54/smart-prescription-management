import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useLanguage } from '../../context/LanguageContext'
import { medicationService } from '../../services/medicationService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'

const STATUS_STYLES = {
  DRAFT: 'bg-gray-100 text-gray-700',
  PENDING_CONFIRMATION: 'bg-yellow-100 text-yellow-800',
  ACTIVE: 'bg-green-100 text-green-800',
  PAUSED: 'bg-orange-100 text-orange-800',
  COMPLETED: 'bg-blue-100 text-blue-800',
  CANCELLED: 'bg-red-100 text-red-700',
  REQUIRES_CLARIFICATION: 'bg-purple-100 text-purple-800',
}

export default function ScheduleDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { t } = useLanguage()

  const [schedule, setSchedule] = useState(null)
  const [reminderStats, setReminderStats] = useState({})
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState(null)
  const [feedback, setFeedback] = useState('')

  const [editingTimes, setEditingTimes] = useState(false)
  const [reminderTimes, setReminderTimes] = useState([])
  const [newTime, setNewTime] = useState('08:00')

  const loadSchedule = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await medicationService.getScheduleById(id)
      const s = res.data.data.schedule
      setSchedule(s)
      setReminderStats(res.data.data.reminderStats || {})
      setReminderTimes(s.patientReminderTimes || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load schedule details.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadSchedule()
  }, [loadSchedule])

  async function handleAction(actionFn, successMsg) {
    try {
      setActionLoading(true)
      setError(null)
      setFeedback('')
      const res = await actionFn()
      setFeedback(res?.data?.message || successMsg)
      await loadSchedule()
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed.')
    } finally {
      setActionLoading(false)
    }
  }

  function addTime() {
    if (newTime && !reminderTimes.includes(newTime)) {
      setReminderTimes([...reminderTimes, newTime].sort())
    }
  }

  function removeTime(time) {
    setReminderTimes(reminderTimes.filter((item) => item !== time))
  }

  async function saveUpdatedTimes() {
    if (reminderTimes.length === 0) {
      setError('Please select at least one reminder time.')
      return
    }
    await handleAction(
      () => medicationService.updateSchedule(id, { patientReminderTimes: reminderTimes }),
      'Reminder times updated.'
    )
    setEditingTimes(false)
  }

  if (loading) return <LoadingState message={t('loadingSchedules') || 'Loading schedule details...'} />
  if (error && !schedule) return <ErrorState message={error} onRetry={loadSchedule} />

  const isDraftOrPending = ['DRAFT', 'PENDING_CONFIRMATION'].includes(schedule.status)
  const isActive = schedule.status === 'ACTIVE'
  const isPaused = schedule.status === 'PAUSED'
  const canCancel = ['DRAFT', 'PENDING_CONFIRMATION', 'ACTIVE', 'PAUSED'].includes(schedule.status)

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title={`💊 ${schedule.medicineName}`}
        subtitle={t('scheduleDetailsSubtitle') || 'View verified prescription instructions and manage reminder preferences.'}
        badge={t(schedule.status) || schedule.status}
        badgeColor={STATUS_STYLES[schedule.status] || 'bg-gray-100 text-gray-700'}
        backUrl="/patient/medication-schedule"
      />

      {feedback && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-xs text-green-800 font-medium">
          ✅ {feedback}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700 font-medium">
          ⚠️ {error}
        </div>
      )}

      {/* Main Details Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h3 className="text-sm font-bold text-gray-900 mb-4">{t('medicineDetails') || 'Medicine Details'}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-gray-500 font-semibold">{t('medicineName') || 'Medicine'}:</span>{' '}
            <span className="text-gray-900 font-bold">{schedule.medicineName}</span>
          </div>
          <div>
            <span className="text-gray-500 font-semibold">{t('strength') || 'Strength'}:</span>{' '}
            <span className="text-gray-900">{schedule.strength || 'N/A'}</span>
          </div>
          <div>
            <span className="text-gray-500 font-semibold">{t('dosage') || 'Prescribed Dosage'}:</span>{' '}
            <span className="text-gray-900">{schedule.prescribedDosage}</span>
          </div>
          <div>
            <span className="text-gray-500 font-semibold">{t('frequency') || 'Frequency'}:</span>{' '}
            <span className="text-gray-900">{schedule.frequency}</span>
          </div>
          <div>
            <span className="text-gray-500 font-semibold">{t('duration') || 'Duration'}:</span>{' '}
            <span className="text-gray-900">{schedule.duration || 'Not specified'}</span>
          </div>
          <div>
            <span className="text-gray-500 font-semibold">{t('route') || 'Route'}:</span>{' '}
            <span className="text-gray-900">{schedule.route || 'Oral'}</span>
          </div>
          <div>
            <span className="text-gray-500 font-semibold">{t('startDate') || 'Start Date'}:</span>{' '}
            <span className="text-gray-900">
              {new Date(schedule.startDate).toLocaleDateString('en-IN', { timeZone: schedule.timezone || 'Asia/Kolkata' })}
            </span>
          </div>
          <div>
            <span className="text-gray-500 font-semibold">{t('endDate') || 'End Date'}:</span>{' '}
            <span className="text-gray-900">
              {schedule.endDate
                ? new Date(schedule.endDate).toLocaleDateString('en-IN', { timeZone: schedule.timezone || 'Asia/Kolkata' })
                : 'Ongoing'}
            </span>
          </div>
          <div>
            <span className="text-gray-500 font-semibold">{t('timezone') || 'Timezone'}:</span>{' '}
            <span className="text-gray-900">{schedule.timezone || 'Asia/Kolkata'}</span>
          </div>
          {schedule.patientConfirmedAt && (
            <div>
              <span className="text-gray-500 font-semibold">{t('confirmedAt') || 'Confirmed At'}:</span>{' '}
              <span className="text-gray-900">
                {new Date(schedule.patientConfirmedAt).toLocaleString('en-IN', { timeZone: schedule.timezone || 'Asia/Kolkata' })}
              </span>
            </div>
          )}
        </div>

        {schedule.originalTimingInstructions && (
          <div className="mt-4 bg-blue-50 rounded-lg p-3">
            <p className="text-[11px] font-semibold text-blue-800">{t('doctorTimingInstructions') || 'Doctor Timing Instructions'}</p>
            <p className="text-xs text-blue-900 mt-0.5">{schedule.originalTimingInstructions}</p>
          </div>
        )}

        {schedule.additionalInstructions && (
          <div className="mt-3 bg-gray-50 rounded-lg p-3">
            <p className="text-[11px] font-semibold text-gray-700">{t('additionalInstructions') || 'Additional Instructions'}</p>
            <p className="text-xs text-gray-800 mt-0.5">{schedule.additionalInstructions}</p>
          </div>
        )}
      </div>

      {/* Patient Reminder Times */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-gray-900">🔔 {t('patientReminderTimes') || 'Your Reminder Times'}</h3>
            <p className="text-[11px] text-gray-500">
              {t('reminderTimesNote') || 'Personal notification preferences — does not alter the doctor\'s prescription.'}
            </p>
          </div>
          {(isDraftOrPending || isActive) && !editingTimes && (
            <button
              onClick={() => setEditingTimes(true)}
              className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold transition"
            >
              ✏️ {t('editReminderTimes') || 'Edit Reminder Times'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 mb-3">
          {reminderTimes.length === 0 ? (
            <p className="text-xs text-orange-600 italic">{t('noReminderTimes') || 'No reminder times configured yet.'}</p>
          ) : (
            reminderTimes.map((time) => (
              <span key={time} className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-800 px-3 py-1.5 rounded-full text-xs font-bold">
                🕐 {time}
                {editingTimes && (
                  <button onClick={() => removeTime(time)} className="text-blue-500 hover:text-red-600 font-bold">
                    ✕
                  </button>
                )}
              </span>
            ))
          )}
        </div>

        {editingTimes && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100">
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs"
            />
            <button
              onClick={addTime}
              className="px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold hover:bg-blue-200 transition"
            >
              + {t('addTime') || 'Add Time'}
            </button>
            <button
              onClick={saveUpdatedTimes}
              disabled={actionLoading}
              className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 transition disabled:opacity-50"
            >
              {t('saveTimes') || 'Save Times'}
            </button>
            <button
              onClick={() => {
                setReminderTimes(schedule.patientReminderTimes || [])
                setEditingTimes(false)
              }}
              className="px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg text-xs font-semibold hover:bg-gray-200 transition"
            >
              {t('cancel') || 'Cancel'}
            </button>
          </div>
        )}
      </div>

      {/* Reminder Delivery Stats */}
      {Object.keys(reminderStats).length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="text-sm font-bold text-gray-900 mb-3">📊 {t('reminderStats') || 'Reminder Delivery Summary'}</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {['PENDING', 'SENT', 'CANCELLED', 'FAILED'].map((st) => (
              <div key={st} className="bg-gray-50 rounded-lg p-3 text-center">
                <p className="text-lg font-bold text-gray-900">{reminderStats[st] || 0}</p>
                <p className="text-[10px] font-semibold text-gray-500 uppercase">{t(st) || st}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lifecycle Actions */}
      <div className="flex flex-wrap gap-3">
        {isDraftOrPending && (
          <button
            onClick={() => navigate(`/patient/medication-schedule/${id}/confirm`)}
            className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold transition"
          >
            ✅ {t('confirmSchedule') || 'Review & Confirm Schedule'}
          </button>
        )}

        {isActive && (
          <button
            onClick={() => handleAction(() => medicationService.pauseSchedule(id), 'Schedule paused.')}
            disabled={actionLoading}
            className="px-5 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
          >
            ⏸️ {t('pauseSchedule') || 'Pause Schedule'}
          </button>
        )}

        {isPaused && (
          <button
            onClick={() => handleAction(() => medicationService.resumeSchedule(id), 'Schedule resumed.')}
            disabled={actionLoading}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
          >
            ▶️ {t('resumeSchedule') || 'Resume Schedule'}
          </button>
        )}

        {canCancel && (
          <button
            onClick={() => {
              if (window.confirm('Cancel this medication schedule and all future pending reminders?')) {
                handleAction(() => medicationService.cancelSchedule(id), 'Schedule cancelled.')
              }
            }}
            disabled={actionLoading}
            className="px-5 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition disabled:opacity-50"
          >
            🗑️ {t('cancelSchedule') || 'Cancel Schedule'}
          </button>
        )}
      </div>
    </div>
  )
}
