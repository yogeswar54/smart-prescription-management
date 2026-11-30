import { useState, useEffect, useCallback } from 'react'
import { doctorService } from '../../services/doctorService'
import { prescriptionService } from '../../services/prescriptionService'
import { useLanguage } from '../../context/LanguageContext'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

export default function FindDoctor() {
  const { t, language, supportedLanguages } = useLanguage()

  const [doctors, setDoctors] = useState([])
  const [specializations, setSpecializations] = useState([])
  const [consultations, setConsultations] = useState([])
  const [myPrescriptions, setMyPrescriptions] = useState([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [specFilter, setSpecFilter] = useState('')
  const [selectedDoctor, setSelectedDoctor] = useState(null)

  const [symptoms, setSymptoms] = useState('')
  const [preferredMode, setPreferredMode] = useState('IN_PERSON')
  const [preferredLang, setPreferredLang] = useState(language || 'en')
  const [preferredDateTime, setPreferredDateTime] = useState('')
  const [additionalNotes, setAdditionalNotes] = useState('')
  const [consentShare, setConsentShare] = useState(false)
  const [selectedRxIds, setSelectedRxIds] = useState([])
  const [docs, setDocs] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const loadAll = useCallback(async () => {
    try {
      setLoading(true)
      const [dRes, cRes, pRes] = await Promise.all([
        doctorService.findDoctors({ search, specialization: specFilter }),
        doctorService.getPatientConsultations(),
        prescriptionService.getMyPrescriptions(),
      ])
      setDoctors(dRes.data.data.doctors || [])
      setSpecializations(dRes.data.data.specializations || [])
      setConsultations(cRes.data.data.consultations || [])
      setMyPrescriptions(pRes.data.data?.prescriptions || [])
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load doctors.')
    } finally {
      setLoading(false)
    }
  }, [search, specFilter])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  async function handleSubmitConsultation(e) {
    e.preventDefault()
    if (!selectedDoctor) return
    if (symptoms.trim().length < 5) {
      setError('Please describe your symptoms (at least 5 characters).')
      return
    }

    try {
      setSubmitting(true)
      setError('')
      setFeedback('')

      const formData = new FormData()
      formData.append('doctorId', selectedDoctor.id)
      formData.append('symptoms', symptoms.trim())
      formData.append('preferredLanguage', preferredLang)
      formData.append('preferredMode', preferredMode)
      if (preferredDateTime) formData.append('preferredDateTime', preferredDateTime)
      if (additionalNotes.trim()) formData.append('additionalNotes', additionalNotes.trim())
      formData.append('consentToSharePrescriptions', String(consentShare))
      if (consentShare && selectedRxIds.length > 0) {
        formData.append('authorizedPrescriptionIds', JSON.stringify(selectedRxIds))
      }
      docs.forEach((f) => formData.append('documents', f))

      await doctorService.createConsultationRequest(formData)
      setFeedback('Consultation request submitted successfully!')
      setSelectedDoctor(null)
      setSymptoms('')
      setAdditionalNotes('')
      setConsentShare(false)
      setSelectedRxIds([])
      setDocs([])
      await loadAll()
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to submit consultation request.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancelConsultation(id) {
    try {
      await doctorService.cancelPatientConsultation(id)
      await loadAll()
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not cancel consultation.')
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <PageHeader
        title={t('findDoctorTitle') || 'Find a Doctor & Consultations'}
        subtitle={t('findDoctorSubtitle') || 'Browse verified doctors and request a consultation with explicit consent.'}
      />

      {feedback && <div className="p-3.5 bg-green-50 border border-green-200 rounded-xl text-xs font-semibold text-green-800">✅ {feedback}</div>}
      {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-700">⚠️ {error}</div>}

      {/* Search & Filter */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search doctor by name, clinic, or specialization..."
          className="px-3.5 py-2 border border-gray-300 rounded-xl text-xs"
        />
        <select
          value={specFilter}
          onChange={(e) => setSpecFilter(e.target.value)}
          className="px-3.5 py-2 border border-gray-300 rounded-xl text-xs"
        >
          <option value="">All Specializations</option>
          {specializations.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* Approved Doctors List */}
      {loading ? (
        <LoadingState message="Finding approved doctors..." />
      ) : doctors.length === 0 ? (
        <EmptyState icon="🩺" title="No approved doctors found" subtitle="Try adjusting your search or specialization filter." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {doctors.map((d) => (
            <div key={d.id} className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between">
                  <h3 className="text-sm font-bold text-gray-900">Dr. {d.name}</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700">
                    {d.specialization}
                  </span>
                </div>
                <p className="text-xs text-gray-600">{d.qualification} · {d.yearsOfExperience} yrs exp</p>
                <p className="text-xs text-gray-500">🏥 {d.hospitalName}</p>
                <p className="text-[11px] text-gray-400">{d.hospitalAddress}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {(d.supportedConsultationModes || []).map((m) => (
                    <span key={m} className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-semibold">
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={() => {
                  setSelectedDoctor(d)
                  setPreferredMode(d.supportedConsultationModes?.[0] || 'IN_PERSON')
                  setError('')
                }}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition"
              >
                Request Consultation
              </button>
            </div>
          ))}
        </div>
      )}

      {/* My Consultation Requests */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-gray-900">📋 {t('myConsultations') || 'My Consultation Requests'}</h3>
        {consultations.length === 0 ? (
          <p className="text-xs text-gray-500">You have not submitted any consultation requests yet.</p>
        ) : (
          <div className="space-y-3">
            {consultations.map((c) => (
              <div key={c._id} className="border border-gray-100 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-gray-900">
                    Dr. {c.doctor?.name || 'Doctor'}{' '}
                    <span className="text-xs font-normal text-gray-500">
                      ({c.doctorProfile?.specialization || 'Specialist'})
                    </span>
                  </p>
                  <p className="text-xs text-gray-600 mt-0.5">{c.symptoms}</p>
                  {c.rejectionReason && (
                    <p className="text-[11px] text-red-600 mt-0.5">Rejection reason: {c.rejectionReason}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700">
                    {c.status}
                  </span>
                  {['REQUESTED', 'ACCEPTED'].includes(c.status) && (
                    <button
                      onClick={() => handleCancelConsultation(c._id)}
                      className="px-3 py-1 bg-red-50 text-red-700 rounded-lg text-[11px] font-semibold"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Consultation Request Modal */}
      {selectedDoctor && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleSubmitConsultation} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl my-8">
            <h3 className="text-base font-bold text-gray-900">
              Request Consultation with Dr. {selectedDoctor.name}
            </h3>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Symptoms / Health Concerns *</label>
              <textarea
                rows={3}
                required
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="Describe your symptoms or reason for consultation..."
                className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Consultation Mode</label>
                <select value={preferredMode} onChange={(e) => setPreferredMode(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs">
                  {(selectedDoctor.supportedConsultationModes || ['IN_PERSON']).map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Preferred Language</label>
                <select value={preferredLang} onChange={(e) => setPreferredLang(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs">
                  {supportedLanguages.map((l) => (
                    <option key={l.code} value={l.code}>{l.native} ({l.name})</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Preferred Date & Time (Optional)</label>
              <input type="datetime-local" value={preferredDateTime} onChange={(e) => setPreferredDateTime(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Optional Supporting Documents (PDF/Images, max 3)</label>
              <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setDocs(Array.from(e.target.files || []).slice(0, 3))} className="w-full text-xs" />
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2">
              <label className="flex items-start gap-2 text-xs text-gray-800 cursor-pointer">
                <input type="checkbox" checked={consentShare} onChange={(e) => setConsentShare(e.target.checked)} className="mt-0.5 h-4 w-4" />
                <span>I consent to share selected previous prescriptions with Dr. {selectedDoctor.name} for this consultation.</span>
              </label>

              {consentShare && myPrescriptions.length > 0 && (
                <div className="pl-6 space-y-1 max-h-28 overflow-y-auto">
                  {myPrescriptions.map((rx) => (
                    <label key={rx._id} className="flex items-center gap-2 text-[11px] text-gray-700">
                      <input
                        type="checkbox"
                        checked={selectedRxIds.includes(rx._id)}
                        onChange={(e) => {
                          setSelectedRxIds((prev) =>
                            e.target.checked ? [...prev, rx._id] : prev.filter((id) => id !== rx._id)
                          )
                        }}
                      />
                      {rx.title} ({new Date(rx.createdAt).toLocaleDateString('en-IN')})
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedDoctor(null)} className="px-4 py-2 bg-gray-100 rounded-xl text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" disabled={submitting} className="px-5 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold disabled:opacity-50">
                {submitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
