import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useLanguage } from '../../context/LanguageContext'
import { medicationService } from '../../services/medicationService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'

export default function ScheduleConfirmation() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { t } = useLanguage()

  const [schedule, setSchedule] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [reminderTimes, setReminderTimes] = useState([])
  const [newTime, setNewTime] = useState('08:00')

  const loadSchedule = useCallback(async () => {
    try {
      setLoading(true)
      const res = await medicationService.getScheduleById(id)
      const s = res.data.data.schedule
      setSchedule(s)
      setReminderTimes(s.patientReminderTimes || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load schedule.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadSchedule()
  }, [loadSchedule])

  function addReminderTime() {
    if (newTime && !reminderTimes.includes(newTime)) {
      const updated = [...reminderTimes, newTime].sort()
      setReminderTimes(updated)
    }
  }

  function removeTime(time) {
    setReminderTimes(reminderTimes.filter((t) => t !== time))
  }

  async function handleSaveTimes() {
    try {
      await medicationService.updateSchedule(id, { patientReminderTimes: reminderTimes })
      await loadSchedule()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save reminder times.')
    }
  }

  async function handleConfirm() {
    if (reminderTimes.length === 0) {
      setError('Please add at least one reminder time before confirming.')
      return
    }

    try {
      setConfirming(true)
      setError(null)
      // Save times first, then confirm
      await medicationService.updateSchedule(id, { patientReminderTimes: reminderTimes })
      await medicationService.confirmSchedule(id)
      navigate('/patient/medication-schedule', { replace: true })
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to confirm schedule.')
    } finally {
      setConfirming(false)
    }
  }

  if (loading) return <LoadingState message="Loading schedule details..." />
  if (error && !schedule) return <ErrorState message={error} onRetry={loadSchedule} />

  const isConfirmable = schedule?.status === 'DRAFT' || schedule?.status === 'PENDING_CONFIRMATION'

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader
        title={t('confirmSchedule') || 'Confirm Medication Schedule'}
        subtitle={t('confirmScheduleSubtitle') || 'Review and confirm your medication schedule before activating reminders.'}
        backUrl="/patient/medication-schedule"
      />

      {/* Medicine Details Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <h3 className="text-sm font-bold text-gray-900 mb-3">💊 {t('medicineDetails') || 'Medicine Details'}</h3>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div><span className="font-semibold text-gray-500">{t('medicineName') || 'Medicine'}:</span> <span className="text-gray-900 font-bold">{schedule.medicineName}</span></div>
          <div><span className="font-semibold text-gray-500">{t('strength') || 'Strength'}:</span> <span className="text-gray-900">{schedule.strength || 'N/A'}</span></div>
          <div><span className="font-semibold text-gray-500">{t('dosage') || 'Dosage'}:</span> <span className="text-gray-900">{schedule.prescribedDosage}</span></div>
          <div><span className="font-semibold text-gray-500">{t('frequency') || 'Frequency'}:</span> <span className="text-gray-900">{schedule.frequency}</span></div>
          <div><span className="font-semibold text-gray-500">{t('duration') || 'Duration'}:</span> <span className="text-gray-900">{schedule.duration || 'Not specified'}</span></div>
          <div><span className="font-semibold text-gray-500">{t('route') || 'Route'}:</span> <span className="text-gray-900">{schedule.route || 'Oral'}</span></div>
          <div><span className="font-semibold text-gray-500">{t('startDate') || 'Start'}:</span> <span className="text-gray-900">{new Date(schedule.startDate).toLocaleDateString('en-IN')}</span></div>
          <div><span className="font-semibold text-gray-500">{t('endDate') || 'End'}:</span> <span className="text-gray-900">{schedule.endDate ? new Date(schedule.endDate).toLocaleDateString('en-IN') : 'Ongoing'}</span></div>
        </div>
        {schedule.originalTimingInstructions && (
          <div className="mt-3 bg-blue-50 rounded-lg p-3">
            <p className="text-[10px] font-semibold text-blue-700">{t('doctorTimingInstructions') || 'Doctor\'s Timing Instructions'}:</p>
            <p className="text-xs text-blue-800">{schedule.originalTimingInstructions}</p>
          </div>
        )}
        {schedule.additionalInstructions && (
          <div className="mt-2 bg-gray-50 rounded-lg p-3">
            <p className="text-[10px] font-semibold text-gray-600">{t('additionalInstructions') || 'Additional Instructions'}:</p>
            <p className="text-xs text-gray-700">{schedule.additionalInstructions}</p>
          </div>
        )}
      </div>

      {/* Reminder Times Configuration */}
      {isConfirmable && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
          <h3 className="text-sm font-bold text-gray-900 mb-1">🔔 {t('setReminderTimes') || 'Set Reminder Times'}</h3>
          <p className="text-[10px] text-gray-500 mb-4">
            {t('reminderTimesNote') || 'These are your personal notification preferences. They do not modify the doctor\'s prescription.'}
          </p>

          {/* Current times */}
          <div className="flex flex-wrap gap-2 mb-3">
            {reminderTimes.map((time) => (
              <span key={time} className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 px-3 py-1.5 rounded-full text-xs font-semibold">
                🕐 {time}
                <button
                  onClick={() => removeTime(time)}
                  className="ml-1 text-blue-500 hover:text-red-500 font-bold"
                >
                  ✕
                </button>
              </span>
            ))}
            {reminderTimes.length === 0 && (
              <p className="text-xs text-orange-500 italic">{t('noReminderTimes') || 'No reminder times set. Add at least one.'}</p>
            )}
          </div>

          {/* Add time */}
          <div className="flex gap-2">
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={addReminderTime}
              className="px-4 py-2 bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg hover:bg-blue-200 transition"
            >
              + {t('addTime') || 'Add Time'}
            </button>
            <button
              onClick={handleSaveTimes}
              className="px-4 py-2 bg-gray-100 text-gray-700 text-xs font-semibold rounded-lg hover:bg-gray-200 transition"
            >
              {t('saveTimes') || 'Save'}
            </button>
          </div>
        </div>
      )}

      {/* Warning for timing gaps */}
      {schedule.hasTimingGaps && (
        <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 mb-6">
          <p className="text-xs text-orange-700 font-semibold">⚠️ {t('timingGapWarning') || 'Timing Information Not Specified by Doctor'}</p>
          <ul className="mt-1 text-[10px] text-orange-600 list-disc list-inside">
            {schedule.timingGapReasons?.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
          <p className="text-xs text-red-700">{error}</p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-3">
        {isConfirmable && (
          <button
            onClick={handleConfirm}
            disabled={confirming || reminderTimes.length === 0}
            className="flex-1 py-3 bg-green-600 text-white text-sm font-bold rounded-xl hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {confirming ? (t('confirming') || 'Confirming...') : (t('confirmAndActivate') || '✅ Confirm & Activate Reminders')}
          </button>
        )}
        <button
          onClick={() => navigate('/patient/medication-schedule')}
          className="px-6 py-3 bg-gray-200 text-gray-700 text-sm font-semibold rounded-xl hover:bg-gray-300 transition"
        >
          {t('cancel') || 'Cancel'}
        </button>
      </div>

      {/* Disclaimer */}
      <div className="mt-6 bg-blue-50 border border-blue-200 rounded-xl p-4">
        <p className="text-[10px] text-blue-700">
          ⚕️ {t('scheduleDisclaimerFull') || 'This medication schedule is based on your verified prescription. Reminders are personal notification preferences and do not constitute medical advice. If the doctor did not specify exact times, the reminder times you select are for your convenience only. Always follow your doctor\'s instructions.'}
        </p>
      </div>
    </div>
  )
}
