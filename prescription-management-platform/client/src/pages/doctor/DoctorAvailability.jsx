import { useState, useEffect, useCallback } from 'react'
import { doctorService } from '../../services/doctorService'
import { useLanguage } from '../../context/LanguageContext'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export default function DoctorAvailability() {
  const { t } = useLanguage()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [isAccepting, setIsAccepting] = useState(true)
  const [timezone, setTimezone] = useState('Asia/Kolkata')
  const [weeklySlots, setWeeklySlots] = useState([])

  const loadAvailability = useCallback(async () => {
    try {
      setLoading(true)
      const res = await doctorService.getAvailability()
      const a = res.data.data.availability
      if (a) {
        setIsAccepting(Boolean(a.isAcceptingConsultations))
        setTimezone(a.timezone || 'Asia/Kolkata')
        setWeeklySlots(a.weeklySlots || [])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAvailability()
  }, [loadAvailability])

  function addSlot() {
    setWeeklySlots((prev) => [
      ...prev,
      { dayOfWeek: 1, startTime: '09:00', endTime: '13:00', slotDurationMinutes: 30 },
    ])
  }

  async function handleSave(e) {
    e.preventDefault()
    try {
      setSaving(true)
      setError('')
      setFeedback('')
      await doctorService.updateAvailability({
        timezone,
        isAcceptingConsultations: isAccepting,
        weeklySlots: weeklySlots.map((s) => ({
          dayOfWeek: Number(s.dayOfWeek),
          startTime: s.startTime,
          endTime: s.endTime,
          slotDurationMinutes: Number(s.slotDurationMinutes) || 30,
        })),
      })
      setFeedback('Availability saved successfully.')
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save availability.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState message="Loading availability..." />

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageHeader
        title={t('doctorAvailability') || 'Availability & Schedule'}
        subtitle="Configure your weekly consultation hours or pause incoming requests."
      />

      {feedback && <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs font-semibold text-green-800">✅ {feedback}</div>}
      {error && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-700">⚠️ {error}</div>}

      <form onSubmit={handleSave} className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5">
        <label className="flex items-center gap-3 text-sm font-semibold text-gray-800 cursor-pointer">
          <input
            type="checkbox"
            checked={isAccepting}
            onChange={(e) => setIsAccepting(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-teal-600"
          />
          Accepting New Consultation Requests
        </label>

        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-gray-900">Weekly Consultation Slots</h3>
          <button type="button" onClick={addSlot} className="px-3 py-1.5 bg-teal-50 text-teal-700 rounded-lg text-xs font-bold">
            + Add Slot
          </button>
        </div>

        <div className="space-y-2.5">
          {weeklySlots.map((slot, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-gray-50 p-3 rounded-xl">
              <select
                value={slot.dayOfWeek}
                onChange={(e) =>
                  setWeeklySlots((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, dayOfWeek: Number(e.target.value) } : s))
                  )
                }
                className="px-2.5 py-2 border border-gray-300 rounded-lg text-xs bg-white"
              >
                {DAYS.map((d, di) => (
                  <option key={d} value={di}>{d}</option>
                ))}
              </select>
              <input
                type="time"
                value={slot.startTime}
                onChange={(e) =>
                  setWeeklySlots((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, startTime: e.target.value } : s))
                  )
                }
                className="px-2.5 py-2 border border-gray-300 rounded-lg text-xs bg-white"
              />
              <input
                type="time"
                value={slot.endTime}
                onChange={(e) =>
                  setWeeklySlots((prev) =>
                    prev.map((s, i) => (i === idx ? { ...s, endTime: e.target.value } : s))
                  )
                }
                className="px-2.5 py-2 border border-gray-300 rounded-lg text-xs bg-white"
              />
              <button
                type="button"
                onClick={() => setWeeklySlots((prev) => prev.filter((_, i) => i !== idx))}
                className="px-3 py-2 bg-red-50 text-red-700 rounded-lg text-xs font-bold"
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold"
        >
          {saving ? 'Saving...' : 'Save Availability'}
        </button>
      </form>
    </div>
  )
}
