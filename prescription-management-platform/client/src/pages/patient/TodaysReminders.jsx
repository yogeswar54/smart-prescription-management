import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../../context/LanguageContext'
import { medicationService } from '../../services/medicationService'
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  showGenericMedicationNotification,
} from '../../utils/browserNotifications'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'
import EmptyState from '../../components/common/EmptyState'

function formatYyyyMmDd(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function addDays(date, offset) {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + offset)
  return copy
}

export default function TodaysReminders() {
  const { t } = useLanguage()
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'

  const [viewMode, setViewMode] = useState('daily') // 'daily' | 'weekly' | 'byMedicine'
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [reminders, setReminders] = useState([])
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [notifPermission, setNotifPermission] = useState(() => getBrowserNotificationPermission())

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const dateStr = formatYyyyMmDd(selectedDate)
      let extraParams = { date: dateStr }
      if (viewMode === 'weekly') {
        const weekEnd = addDays(selectedDate, 6)
        extraParams = { startDate: dateStr, endDate: formatYyyyMmDd(weekEnd) }
      }

      const [remRes, notifRes] = await Promise.all([
        medicationService.getTodaysReminders(timezone, extraParams),
        medicationService.getNotifications({ limit: 10 }),
      ])

      setReminders(remRes.data.data?.reminders || [])
      setNotifications(notifRes.data.data?.notifications || [])
      setUnreadCount(notifRes.data.data?.unreadCount || 0)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load medication reminders.')
    } finally {
      setLoading(false)
    }
  }, [selectedDate, viewMode, timezone])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function handleEnableBrowserNotifications() {
    const perm = await requestBrowserNotificationPermission()
    setNotifPermission(perm)
    if (perm === 'granted') {
      showGenericMedicationNotification()
    }
  }

  async function handleMarkRead(notifId) {
    try {
      await medicationService.markNotificationRead(notifId)
      setNotifications((prev) =>
        prev.map((n) => (n._id === notifId ? { ...n, isRead: true } : n))
      )
      setUnreadCount((c) => Math.max(0, c - 1))
    } catch {
      // Ignore silent read errors
    }
  }

  function formatLocalTime(isoStr, tz) {
    return new Date(isoStr).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: tz || timezone,
    })
  }

  function formatLocalDay(isoStr, tz) {
    return new Date(isoStr).toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone: tz || timezone,
    })
  }

  // Group reminders by medicine for medicine-wise view
  const medicineGroups = reminders.reduce((acc, r) => {
    const key = r.medicineName
    if (!acc[key]) acc[key] = []
    acc[key].push(r)
    return acc
  }, {})

  // Group reminders by local date for weekly view
  const dayGroups = reminders.reduce((acc, r) => {
    const dayLabel = formatLocalDay(r.scheduledAt, r.timezone)
    if (!acc[dayLabel]) acc[dayLabel] = []
    acc[dayLabel].push(r)
    return acc
  }, {})

  if (loading) return <LoadingState message={t('loadingReminders') || 'Loading medication reminders...'} />
  if (error) return <ErrorState message={error} onRetry={loadData} />

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title={t('todaysReminders') || "Medication Reminders"}
        subtitle={`${t('localTimezone') || 'Local timezone'}: ${timezone}`}
        actions={
          <Link
            to="/patient/medication-schedule"
            className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition"
          >
            {t('viewAllSchedules') || 'All Schedules'}
          </Link>
        }
      />

      {/* Browser Notification Consent Banner */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-gray-900">
            🔔 {t('browserNotifications') || 'Browser & In-App Notifications'}
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {notifPermission === 'granted' &&
              (t('notifGranted') || 'Browser alerts enabled. Lock-screen previews use generic text for your privacy.')}
            {notifPermission === 'denied' &&
              (t('notifDenied') || 'Browser notifications are blocked. In-app notifications remain active below.')}
            {notifPermission === 'default' &&
              (t('notifPrompt') || 'Enable browser notifications to receive alerts while the app is open.')}
            {notifPermission === 'unsupported' &&
              (t('notifUnsupported') || 'This browser does not support Web Notifications. In-app notifications remain active.')}
          </p>
        </div>
        {notifPermission === 'default' && (
          <button
            onClick={handleEnableBrowserNotifications}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shrink-0 transition"
          >
            {t('enableNotifications') || 'Enable Browser Alerts'}
          </button>
        )}
      </div>

      {/* View Mode Tabs & Date Navigator */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {[
            { id: 'daily', label: t('dailyView') || 'Daily View' },
            { id: 'weekly', label: t('weeklyView') || 'Weekly View' },
            { id: 'byMedicine', label: t('medicineWise') || 'By Medicine' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setViewMode(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                viewMode === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedDate((d) => addDays(d, viewMode === 'weekly' ? -7 : -1))}
            className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-xs font-bold text-gray-700"
          >
            ‹
          </button>
          <input
            type="date"
            value={formatYyyyMmDd(selectedDate)}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(new Date(`${e.target.value}T00:00:00`))
            }}
            className="px-2.5 py-1 border border-gray-300 rounded-lg text-xs font-medium"
          />
          <button
            onClick={() => setSelectedDate(new Date())}
            className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold"
          >
            {t('today') || 'Today'}
          </button>
          <button
            onClick={() => setSelectedDate((d) => addDays(d, viewMode === 'weekly' ? 7 : 1))}
            className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-xs font-bold text-gray-700"
          >
            ›
          </button>
        </div>
      </div>

      {/* Reminders List */}
      {reminders.length === 0 ? (
        <EmptyState
          title={t('noRemindersForDate') || 'No Reminders Scheduled'}
          subtitle={t('noRemindersSubtitle') || 'No medication reminders are scheduled for this period.'}
          icon="⏰"
        />
      ) : viewMode === 'daily' ? (
        <div className="space-y-3">
          {reminders.map((r) => (
            <div key={r._id} className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="px-3 py-2 bg-blue-50 text-blue-800 rounded-xl text-xs font-extrabold min-w-[82px] text-center">
                  {formatLocalTime(r.scheduledAt, r.timezone)}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-gray-900">
                    💊 {r.medicineName} {r.strength ? `(${r.strength})` : ''}
                  </h4>
                  <p className="text-xs text-gray-600 mt-0.5">
                    {r.prescribedDosage}
                    {r.additionalInstructions ? ` · ${r.additionalInstructions}` : ''}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700">
                {t(r.notificationStatus) || r.notificationStatus}
              </span>
            </div>
          ))}
        </div>
      ) : viewMode === 'weekly' ? (
        <div className="space-y-4">
          {Object.entries(dayGroups).map(([dayLabel, items]) => (
            <div key={dayLabel} className="bg-white border border-gray-200 rounded-xl p-4">
              <h4 className="text-xs font-bold text-gray-800 mb-3 border-b border-gray-100 pb-2">
                📅 {dayLabel} ({items.length})
              </h4>
              <div className="space-y-2">
                {items.map((r) => (
                  <div key={r._id} className="flex items-center justify-between text-xs bg-gray-50 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-blue-700">{formatLocalTime(r.scheduledAt, r.timezone)}</span>
                      <span className="font-semibold text-gray-900">{r.medicineName}</span>
                      {r.strength && <span className="text-gray-500">{r.strength}</span>}
                      <span className="text-gray-500">· {r.prescribedDosage}</span>
                    </div>
                    <span className="text-[10px] font-semibold text-gray-500">{t(r.notificationStatus) || r.notificationStatus}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(medicineGroups).map(([medName, items]) => (
            <div key={medName} className="bg-white border border-gray-200 rounded-xl p-4">
              <h4 className="text-sm font-bold text-gray-900 mb-3">💊 {medName}</h4>
              <div className="flex flex-wrap gap-2">
                {items.map((r) => (
                  <div key={r._id} className="bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 text-xs">
                    <p className="font-bold text-blue-800">{formatLocalTime(r.scheduledAt, r.timezone)}</p>
                    <p className="text-[10px] text-blue-600">{formatLocalDay(r.scheduledAt, r.timezone)}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* In-App Notifications Inbox */}
      <div className="bg-white border border-gray-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-gray-900">
            📬 {t('inAppNotifications') || 'In-App Notifications'}
            {unreadCount > 0 && (
              <span className="ml-2 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-[10px] font-bold">
                {unreadCount} {t('unread') || 'unread'}
              </span>
            )}
          </h3>
        </div>
        {notifications.length === 0 ? (
          <p className="text-xs text-gray-500">{t('noNotifications') || 'No notifications yet.'}</p>
        ) : (
          <div className="space-y-2">
            {notifications.map((n) => (
              <div
                key={n._id}
                className={`rounded-lg p-3 border text-xs flex items-start justify-between gap-3 ${
                  n.isRead ? 'bg-gray-50 border-gray-100' : 'bg-blue-50 border-blue-200'
                }`}
              >
                <div>
                  <p className="font-bold text-gray-900">{n.title}</p>
                  <p className="text-gray-600 mt-0.5">
                    {n.detailedInfo?.medicineName
                      ? `${n.detailedInfo.medicineName} ${n.detailedInfo.strength || ''} — ${n.detailedInfo.dosage || ''} (${n.detailedInfo.scheduledTime || ''})`
                      : n.message}
                  </p>
                </div>
                {!n.isRead && (
                  <button
                    onClick={() => handleMarkRead(n._id)}
                    className="px-2.5 py-1 bg-white border border-blue-200 text-blue-700 rounded-lg text-[10px] font-semibold hover:bg-blue-100 shrink-0"
                  >
                    {t('markRead') || 'Mark Read'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
