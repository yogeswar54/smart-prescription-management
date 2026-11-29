import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../../context/LanguageContext'
import { adherenceService } from '../../services/adherenceService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'
import EmptyState from '../../components/common/EmptyState'

const STATUS_BADGES = {
  PENDING: 'bg-amber-100 text-amber-800',
  TAKEN: 'bg-green-100 text-green-800',
  SKIPPED: 'bg-slate-200 text-slate-700',
  MISSED: 'bg-red-100 text-red-700',
}

export default function PatientHistory() {
  const { t } = useLanguage()

  const [summary, setSummary] = useState(null)
  const [history, setHistory] = useState([])
  const [medicines, setMedicines] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [statusFilter, setStatusFilter] = useState('')
  const [medicineFilter, setMedicineFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const params = {}
      if (statusFilter) params.status = statusFilter
      if (medicineFilter) params.medicineName = medicineFilter
      if (startDate) params.startDate = startDate
      if (endDate) params.endDate = endDate

      const [sumRes, histRes] = await Promise.all([
        adherenceService.getAdherenceSummary(params),
        adherenceService.getAdherenceHistory(params),
      ])

      setSummary(sumRes.data.data.summary)
      setHistory(histRes.data.data.history || [])
      setMedicines(histRes.data.data.medicines || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load medication adherence history.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, medicineFilter, startDate, endDate])

  useEffect(() => {
    loadData()
  }, [loadData])

  if (loading) return <LoadingState message={t('loadingHistory') || 'Loading medication adherence history...'} />
  if (error) return <ErrorState message={error} onRetry={loadData} />

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <PageHeader
        title={t('medicationHistory') || 'Medication Adherence & History'}
        subtitle={t('medicationHistorySubtitle') || 'Track your confirmed doses, skipped doses, and overall adherence rate.'}
        actions={
          <Link
            to="/patient/medication-reminders"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition"
          >
            ⏰ {t('todaysReminders') || "Today's Medication"}
          </Link>
        }
      />

      {/* Adherence Summary Cards */}
      {summary && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-gray-900">📊 {t('adherenceSummary') || 'Medication Adherence Summary'}</h3>
              <p className="text-[11px] text-gray-500">
                {t('adherenceFormulaNote') || 'Adherence % is calculated from completed doses (Taken / (Taken + Skipped + Missed)). Pending doses are excluded.'}
              </p>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-emerald-600">{summary.adherencePercentage}%</span>
              <p className="text-[10px] font-semibold text-gray-500 uppercase">{t('adherenceRate') || 'Adherence Rate'}</p>
            </div>
          </div>

          <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${summary.adherencePercentage}%` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-gray-50 rounded-xl p-3 text-center">
              <p className="text-xl font-bold text-gray-900">{summary.totalScheduled}</p>
              <p className="text-[11px] text-gray-500 font-medium">{t('totalScheduled') || 'Total Scheduled'}</p>
            </div>
            <div className="bg-green-50 rounded-xl p-3 text-center">
              <p className="text-xl font-bold text-green-700">{summary.taken}</p>
              <p className="text-[11px] text-green-700 font-medium">{t('adherence_TAKEN') || 'Taken'}</p>
            </div>
            <div className="bg-slate-100 rounded-xl p-3 text-center">
              <p className="text-xl font-bold text-slate-700">{summary.skipped}</p>
              <p className="text-[11px] text-slate-600 font-medium">{t('adherence_SKIPPED') || 'Skipped'}</p>
            </div>
            <div className="bg-red-50 rounded-xl p-3 text-center">
              <p className="text-xl font-bold text-red-700">{summary.missed}</p>
              <p className="text-[11px] text-red-700 font-medium">{t('adherence_MISSED') || 'Missed'}</p>
            </div>
            <div className="bg-amber-50 rounded-xl p-3 text-center">
              <p className="text-xl font-bold text-amber-700">{summary.pending}</p>
              <p className="text-[11px] text-amber-700 font-medium">{t('adherence_PENDING') || 'Pending'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">{t('filterByStatus') || 'Status'}</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
          >
            <option value="">{t('allStatuses') || 'All Statuses'}</option>
            <option value="TAKEN">{t('adherence_TAKEN') || 'Taken'}</option>
            <option value="SKIPPED">{t('adherence_SKIPPED') || 'Skipped'}</option>
            <option value="MISSED">{t('adherence_MISSED') || 'Missed'}</option>
            <option value="PENDING">{t('adherence_PENDING') || 'Pending'}</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">{t('filterByMedicine') || 'Medicine'}</label>
          <select
            value={medicineFilter}
            onChange={(e) => setMedicineFilter(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
          >
            <option value="">{t('allMedicines') || 'All Medicines'}</option>
            {medicines.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">{t('startDate') || 'From Date'}</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-600 mb-1">{t('endDate') || 'To Date'}</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs"
          />
        </div>
      </div>

      {/* History List */}
      {history.length === 0 ? (
        <EmptyState
          title={t('noHistoryRecords') || 'No Medication History Found'}
          subtitle={t('noHistorySubtitle') || 'Confirmed, skipped, or scheduled medication doses will appear here.'}
          icon="📜"
        />
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-600">
                <tr>
                  <th className="px-4 py-3 font-bold">{t('date') || 'Date'}</th>
                  <th className="px-4 py-3 font-bold">{t('medicineName') || 'Medicine'}</th>
                  <th className="px-4 py-3 font-bold">{t('scheduledTime') || 'Scheduled Time'}</th>
                  <th className="px-4 py-3 font-bold">{t('actualTime') || 'Confirmed Time'}</th>
                  <th className="px-4 py-3 font-bold">{t('status') || 'Status'}</th>
                  <th className="px-4 py-3 font-bold">{t('notes') || 'Notes / Reason'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {history.map((item) => {
                  const tz = item.patientTimezone || 'Asia/Kolkata'
                  return (
                    <tr key={item._id} className="hover:bg-gray-50/70">
                      <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                        {new Date(item.scheduledAt).toLocaleDateString('en-IN', { timeZone: tz })}
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-900">
                        {item.medicineName} {item.strength ? `(${item.strength})` : ''}
                        <div className="text-[10px] font-normal text-gray-500">{item.prescribedDosage}</div>
                      </td>
                      <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                        {new Date(item.scheduledAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                          timeZone: tz,
                        })}
                      </td>
                      <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                        {item.actualTakenAt
                          ? new Date(item.actualTakenAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: true,
                              timeZone: tz,
                            })
                          : '—'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            STATUS_BADGES[item.status] || 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {t(`adherence_${item.status}`) || item.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600 max-w-xs">
                        {item.skippedReason || (item.status === 'MISSED' ? (t('unconfirmedGracePeriod') || 'Unconfirmed after grace period') : '—')}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
