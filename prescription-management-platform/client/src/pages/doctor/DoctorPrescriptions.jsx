import { useState, useEffect, useCallback } from 'react'
import { doctorService } from '../../services/doctorService'
import { useLanguage } from '../../context/LanguageContext'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

const EMPTY_MED = {
  medicineName: '',
  strength: '',
  dosage: '',
  frequency: '',
  duration: '',
  route: 'Oral',
  timing: '',
  instructions: '',
}

export default function DoctorPrescriptions() {
  const { t } = useLanguage()
  const [consultations, setConsultations] = useState([])
  const [prescriptions, setPrescriptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const [consultationId, setConsultationId] = useState('')
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [medicines, setMedicines] = useState([{ ...EMPTY_MED }])
  const [signedFile, setSignedFile] = useState(null)

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const [cRes, pRes] = await Promise.all([
        doctorService.getConsultations(),
        doctorService.getMyPrescriptions(),
      ])
      const eligible = (cRes.data.data.consultations || []).filter((c) =>
        ['ACCEPTED', 'IN_PROGRESS', 'COMPLETED'].includes(c.status)
      )
      setConsultations(eligible)
      setPrescriptions(pRes.data.data.prescriptions || [])
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load prescription workspace.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  function updateMed(idx, field, val) {
    setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)))
  }

  async function handleIssue(e) {
    e.preventDefault()
    if (!consultationId) {
      setError('Please select an authorized consultation.')
      return
    }

    const nonEmptyMeds = medicines.filter((m) => m.medicineName.trim())
    if (nonEmptyMeds.length === 0 && !signedFile) {
      setError('Add at least one medicine or attach a signed prescription document.')
      return
    }

    try {
      setSubmitting(true)
      setError('')
      setFeedback('')

      const formData = new FormData()
      formData.append('consultationId', consultationId)
      if (title.trim()) formData.append('title', title.trim())
      if (notes.trim()) formData.append('notes', notes.trim())
      formData.append('medicines', JSON.stringify(nonEmptyMeds))
      if (signedFile) formData.append('prescriptionDocument', signedFile)

      await doctorService.createPrescription(formData, true)
      setFeedback('Prescription issued and linked to the patient record.')
      setTitle('')
      setNotes('')
      setMedicines([{ ...EMPTY_MED }])
      setSignedFile(null)
      await loadData()
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not issue prescription.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <LoadingState message="Loading doctor prescriptions..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('doctorPrescriptionsTitle') || 'Create & Manage Prescriptions'}
        subtitle="Issue structured prescriptions or upload signed prescription documents for authorized consultations."
      />

      {feedback && (
        <div className="p-3.5 bg-green-50 border border-green-200 rounded-xl text-xs font-semibold text-green-800">
          ✅ {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-700">
          ⚠️ {error}
        </div>
      )}

      {/* Create Prescription Form */}
      <form onSubmit={handleIssue} className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5">
        <h3 className="text-sm font-bold text-gray-900">📝 {t('createPrescription') || 'Create Prescription'}</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Authorized Consultation / Patient *</label>
            <select
              value={consultationId}
              onChange={(e) => setConsultationId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs"
            >
              <option value="">Select consultation...</option>
              {consultations.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.patient?.name || 'Patient'} — {c.status} ({new Date(c.createdAt).toLocaleDateString('en-IN')})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Prescription Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Acute Fever Consultation Rx"
              className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs"
            />
          </div>
        </div>

        {/* Medicines List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-gray-700">Medicines</label>
            <button
              type="button"
              onClick={() => setMedicines((prev) => [...prev, { ...EMPTY_MED }])}
              className="px-3 py-1 bg-teal-50 hover:bg-teal-100 text-teal-700 rounded-lg text-xs font-bold"
            >
              + Add Medicine
            </button>
          </div>

          {medicines.map((m, idx) => (
            <div key={idx} className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700">Medicine #{idx + 1}</span>
                {medicines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setMedicines((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-xs text-red-600 font-semibold"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input placeholder="Medicine Name *" value={m.medicineName} onChange={(e) => updateMed(idx, 'medicineName', e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white" />
                <input placeholder="Strength (e.g. 500 mg)" value={m.strength} onChange={(e) => updateMed(idx, 'strength', e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white" />
                <input placeholder="Dosage (e.g. 1 tablet) *" value={m.dosage} onChange={(e) => updateMed(idx, 'dosage', e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white" />
                <input placeholder="Frequency (e.g. Twice daily) *" value={m.frequency} onChange={(e) => updateMed(idx, 'frequency', e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white" />
                <input placeholder="Duration (e.g. 5 days)" value={m.duration} onChange={(e) => updateMed(idx, 'duration', e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white" />
                <input placeholder="Route (e.g. Oral)" value={m.route} onChange={(e) => updateMed(idx, 'route', e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white" />
                <input placeholder="Timing (e.g. After food)" value={m.timing} onChange={(e) => updateMed(idx, 'timing', e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white" />
                <input placeholder="Additional instructions" value={m.instructions} onChange={(e) => updateMed(idx, 'instructions', e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white" />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">General Doctor Instructions</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Hydration, rest, follow-up instructions..."
              className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Optional Signed Prescription Document (PDF/Image)</label>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setSignedFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-gray-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
        >
          {submitting ? 'Issuing Prescription...' : 'Save & Issue Prescription'}
        </button>
      </form>

      {/* Issued Prescriptions List */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6">
        <h3 className="text-sm font-bold text-gray-900 mb-4">Issued Prescriptions ({prescriptions.length})</h3>
        {prescriptions.length === 0 ? (
          <EmptyState icon="📄" title="No prescriptions issued yet" subtitle="Prescriptions you issue will appear here." />
        ) : (
          <div className="space-y-3">
            {prescriptions.map((p) => (
              <div key={p._id} className="border border-gray-100 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-gray-900">{p.title}</p>
                  <p className="text-xs text-gray-500">
                    Patient: {p.patient?.name || 'Patient'} · {p.medicineCount || 0} medicine(s) · {new Date(p.createdAt).toLocaleDateString('en-IN')}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700">
                  {p.sourceType}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
