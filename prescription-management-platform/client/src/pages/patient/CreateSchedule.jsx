import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useLanguage } from '../../context/LanguageContext'
import { prescriptionService } from '../../services/prescriptionService'
import { medicationService } from '../../services/medicationService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'

export default function CreateSchedule() {
  const { prescriptionId } = useParams()
  const navigate = useNavigate()
  const { t } = useLanguage()

  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState(null)
  const [prescription, setPrescription] = useState(null)
  const [verification, setVerification] = useState(null)
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0])
  const [timezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata')
  const [result, setResult] = useState(null)

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const [presRes, verRes] = await Promise.all([
        prescriptionService.getPrescriptionById(prescriptionId),
        prescriptionService.getVerificationDetails(prescriptionId),
      ])
      setPrescription(presRes.data.data?.prescription || presRes.data.data)
      setVerification(verRes.data.data?.verification)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load prescription data.')
    } finally {
      setLoading(false)
    }
  }, [prescriptionId])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function handleGenerate() {
    try {
      setGenerating(true)
      setError(null)
      const res = await medicationService.generateSchedules(prescriptionId, startDate, timezone)
      setResult(res.data.data)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate schedules.')
    } finally {
      setGenerating(false)
    }
  }

  if (loading) return <LoadingState message="Loading prescription data..." />
  if (error && !result) return <ErrorState message={error} onRetry={loadData} />

  const verificationStatus = verification?.verificationStatus
  const isEligible = verificationStatus === 'VERIFIED_BY_PATIENT'

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader
        title={t('createSchedule') || 'Create Medication Schedule'}
        subtitle={t('createScheduleSubtitle') || 'Generate medication schedules from your verified prescription.'}
        backUrl={`/patient/prescriptions/${prescriptionId}`}
      />

      {/* Prescription Info */}
      <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
        <h3 className="text-sm font-bold text-gray-900 mb-3">📄 {t('prescriptionInfo') || 'Prescription Information'}</h3>
        <div className="grid grid-cols-2 gap-3 text-xs text-gray-600">
          <div><span className="font-semibold">Title:</span> {prescription?.title || 'Doctor Prescription'}</div>
          <div><span className="font-semibold">Verification:</span>
            <span className={`ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
              isEligible ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
            }`}>
              {t(verificationStatus) || verificationStatus || 'NOT_STARTED'}
            </span>
          </div>
          <div><span className="font-semibold">Medicines:</span> {verification?.medicineReviews?.length || 0}</div>
          <div><span className="font-semibold">Uploaded:</span> {prescription?.createdAt ? new Date(prescription.createdAt).toLocaleDateString('en-IN') : ''}</div>
        </div>
      </div>

      {/* Eligibility Warning */}
      {!isEligible && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6">
          <p className="text-sm font-semibold text-yellow-800">⚠️ {t('verificationRequired') || 'Prescription Verification Required'}</p>
          <p className="text-xs text-yellow-700 mt-1">
            {t('verificationRequiredMsg') || 'Only prescriptions that have been fully verified by you can generate medication schedules. Please complete the verification process first.'}
          </p>
          <button
            onClick={() => navigate(`/patient/prescriptions/${prescriptionId}/verify`)}
            className="mt-3 px-4 py-2 bg-yellow-600 text-white text-xs font-semibold rounded-lg hover:bg-yellow-700 transition"
          >
            {t('goToVerification') || 'Go to Verification'}
          </button>
        </div>
      )}

      {/* Schedule Configuration */}
      {isEligible && !result && (
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
          <h3 className="text-sm font-bold text-gray-900 mb-4">📅 {t('scheduleConfig') || 'Schedule Configuration'}</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">{t('startDate') || 'Start Date'}</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">{t('timezone') || 'Timezone'}</label>
              <input
                type="text"
                value={timezone}
                disabled
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-gray-50 text-gray-500"
              />
            </div>
          </div>

          {/* Medicine Preview */}
          <h4 className="text-xs font-bold text-gray-700 mb-2">{t('eligibleMedicines') || 'Eligible Medicines from Verified Prescription'}:</h4>
          <div className="space-y-2 mb-4">
            {(verification?.medicineReviews || []).map((med, idx) => {
              const name = med.medicineName?.correctedValue || med.medicineName?.originalValue || `Medicine #${idx + 1}`
              const dosage = med.dosage?.correctedValue || med.dosage?.originalValue || ''
              const freq = med.frequency?.correctedValue || med.frequency?.originalValue || ''
              return (
                <div key={idx} className="flex items-center gap-3 bg-gray-50 rounded-lg p-3 text-xs">
                  <span className="text-lg">💊</span>
                  <div>
                    <p className="font-semibold text-gray-900">{name}</p>
                    <p className="text-gray-500">{dosage} · {freq}</p>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
            <p className="text-[11px] text-blue-700">
              ⚕️ {t('scheduleDisclaimer') || 'Schedules are based on your verified prescription information. Reminder times are your personal preferences — they do not modify the doctor\'s prescription.'}
            </p>
          </div>

          <button
            onClick={handleGenerate}
            disabled={generating}
            className="w-full py-3 bg-blue-600 text-white text-sm font-bold rounded-xl hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {generating ? (t('generating') || 'Generating...') : (t('generateSchedules') || '📋 Generate Medication Schedules')}
          </button>
        </div>
      )}

      {/* Generation Result */}
      {result && (
        <div className="bg-white rounded-xl border border-gray-200 p-5">
          <h3 className="text-sm font-bold text-green-700 mb-3">✅ {t('schedulesGenerated') || 'Schedules Generated'}</h3>

          {result.schedules?.length > 0 && (
            <div className="space-y-2 mb-4">
              {result.schedules.map((s) => (
                <div
                  key={s._id}
                  onClick={() => navigate(`/patient/medication-schedule/${s._id}/confirm`)}
                  className="bg-green-50 border border-green-200 rounded-lg p-3 cursor-pointer hover:bg-green-100 transition"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-gray-900">💊 {s.medicineName}</p>
                      <p className="text-xs text-gray-500">{s.prescribedDosage} · {s.frequency} · {s.duration || 'No duration specified'}</p>
                      {s.hasTimingGaps && (
                        <p className="text-[10px] text-orange-600 mt-1">⚠️ {s.timingGapReasons?.[0] || 'Please set reminder times.'}</p>
                      )}
                    </div>
                    <span className="px-2 py-0.5 bg-gray-200 text-gray-700 rounded-full text-[10px] font-bold">DRAFT</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {result.ineligibleMedicines?.length > 0 && (
            <div className="mt-4">
              <h4 className="text-xs font-bold text-orange-700 mb-2">⚠️ {t('ineligibleMedicines') || 'Ineligible Medicines (require clarification)'}:</h4>
              {result.ineligibleMedicines.map((m, idx) => (
                <div key={idx} className="bg-orange-50 border border-orange-200 rounded-lg p-3 mb-2">
                  <p className="text-xs font-semibold text-gray-800">{m.medicineName || `Medicine #${m.medicineIndex + 1}`}</p>
                  <ul className="text-[10px] text-orange-700 mt-1 list-disc list-inside">
                    {m.issues.map((issue, i) => <li key={i}>{issue}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={() => navigate('/patient/medication-schedule')}
            className="mt-4 w-full py-2.5 bg-blue-600 text-white text-sm font-bold rounded-xl hover:bg-blue-700 transition"
          >
            {t('viewAllSchedules') || 'View All Schedules →'}
          </button>
        </div>
      )}
    </div>
  )
}
