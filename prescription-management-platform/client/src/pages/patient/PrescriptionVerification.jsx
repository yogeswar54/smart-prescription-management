import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'
import LanguageSelector from '../../components/common/LanguageSelector'
import { prescriptionService } from '../../services/prescriptionService'
import { useLanguage } from '../../context/LanguageContext'

export default function PrescriptionVerification() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { t } = useLanguage()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Prescription and Verification states
  const [prescription, setPrescription] = useState(null)
  const [verification, setVerification] = useState(null)
  const [medicineReviews, setMedicineReviews] = useState([])
  const [reviewedFields, setReviewedFields] = useState({})
  const [patientNotes, setPatientNotes] = useState('')

  // Document Viewer states
  const [blobUrl, setBlobUrl] = useState('')
  const [loadingBlob, setLoadingBlob] = useState(false)

  // Editing state for corrections
  const [editingField, setEditingField] = useState(null) // e.g. { medIndex: 0, fieldName: 'medicineName' }
  const [editValue, setEditValue] = useState('')
  const [editReason, setEditReason] = useState('')
  const [showSubmitModal, setShowSubmitModal] = useState(false)

  useEffect(() => {
    let currentBlob = null

    async function loadData() {
      try {
        setLoading(true)
        setError('')
        const res = await prescriptionService.getVerificationDetails(id)
        const { verification: v, prescription: p } = res.data.data

        setPrescription(p)
        setVerification(v)
        setMedicineReviews(v.medicineReviews || [])
        setReviewedFields(v.reviewedFields || {})
        setPatientNotes(v.patientNotes || '')

        // Fetch document blob for side-by-side comparison
        setLoadingBlob(true)
        const fileRes = await prescriptionService.getPrescriptionFileBlob(id, false)
        const url = URL.createObjectURL(fileRes.data)
        currentBlob = url
        setBlobUrl(url)
      } catch (err) {
        setError(err?.response?.data?.message || 'Could not load prescription verification details.')
      } finally {
        setLoading(false)
        setLoadingBlob(false)
      }
    }

    if (id) {
      loadData()
    }

    return () => {
      if (currentBlob) URL.revokeObjectURL(currentBlob)
    }
  }, [id])

  // Field Review Actions
  function handleConfirmField(medIndex, fieldName) {
    const updated = [...medicineReviews]
    const current = updated[medIndex][fieldName] || {}
    updated[medIndex][fieldName] = {
      ...current,
      status: 'CONFIRMED',
      correctedValue: null,
      reviewedAt: new Date().toISOString(),
    }
    updated[medIndex].overallMedicineStatus = 'CONFIRMED'
    setMedicineReviews(updated)
  }

  function handleMarkUnclear(medIndex, fieldName) {
    const updated = [...medicineReviews]
    const current = updated[medIndex][fieldName] || {}
    updated[medIndex][fieldName] = {
      ...current,
      status: 'UNCLEAR',
      reason: 'Handwriting illegible on original document',
      reviewedAt: new Date().toISOString(),
    }
    updated[medIndex].overallMedicineStatus = 'UNCLEAR'
    setMedicineReviews(updated)
  }

  function handleRequireClarification(medIndex, fieldName) {
    const updated = [...medicineReviews]
    const current = updated[medIndex][fieldName] || {}
    updated[medIndex][fieldName] = {
      ...current,
      status: 'REQUIRES_DOCTOR_CLARIFICATION',
      reason: 'Instruction ambiguous, requires doctor or pharmacist advice',
      reviewedAt: new Date().toISOString(),
    }
    updated[medIndex].overallMedicineStatus = 'REQUIRES_DOCTOR_CLARIFICATION'
    setMedicineReviews(updated)
  }

  function startCorrection(medIndex, fieldName, currentVal) {
    setEditingField({ medIndex, fieldName })
    setEditValue(currentVal || '')
    setEditReason('Handwriting is clear on original prescription')
  }

  function saveCorrection() {
    if (!editingField) return
    const { medIndex, fieldName } = editingField
    const updated = [...medicineReviews]
    const current = updated[medIndex][fieldName] || {}

    updated[medIndex][fieldName] = {
      ...current,
      status: 'CORRECTED',
      correctedValue: editValue.trim(),
      reason: editReason.trim(),
      reviewedAt: new Date().toISOString(),
    }
    updated[medIndex].overallMedicineStatus = 'CORRECTED'

    setMedicineReviews(updated)
    setEditingField(null)
    setEditValue('')
    setEditReason('')
  }

  async function handleSaveProgress() {
    try {
      setSaving(true)
      setSuccessMsg('')
      setError('')
      const payload = {
        medicineReviews,
        reviewedFields,
        patientNotes,
      }
      const res = await prescriptionService.updateFieldVerification(id, payload)
      setVerification(res.data.data.verification)
      setSuccessMsg('Verification progress saved successfully.')
      setTimeout(() => setSuccessMsg(''), 4000)
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save verification updates.')
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmitVerification() {
    try {
      setSubmitting(true)
      setError('')
      const payload = {
        medicineReviews,
        reviewedFields,
        patientNotes,
      }
      const res = await prescriptionService.submitVerification(id, payload)
      setShowSubmitModal(false)
      // Navigate to explanation page upon successful review
      navigate(`/patient/prescriptions/${id}/explanation`, {
        state: { verificationSubmitted: true, status: res.data.data.verificationStatus },
      })
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to submit verification.')
      setShowSubmitModal(false)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <LoadingState message="Loading prescription verification workspace…" />
  }

  if (error && !verification) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <ErrorState title="Verification Error" message={error} onRetry={() => window.location.reload()} />
      </div>
    )
  }

  const isPdf =
    prescription?.mimeType === 'application/pdf' ||
    (prescription?.originalFileName && prescription.originalFileName.toLowerCase().endsWith('.pdf'))

  // Calculate review metrics
  const totalMeds = medicineReviews.length
  const reviewedMeds = medicineReviews.filter(
    (m) => m.overallMedicineStatus && m.overallMedicineStatus !== 'UNREVIEWED'
  ).length
  const unclearCount = medicineReviews.filter(
    (m) =>
      m.overallMedicineStatus === 'UNCLEAR' ||
      m.overallMedicineStatus === 'REQUIRES_DOCTOR_CLARIFICATION' ||
      m.medicineName?.status === 'UNCLEAR'
  ).length

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <PageHeader
        title={t('verifyPrescription')}
        subtitle={`Compare AI extraction against original "${prescription?.title || 'Prescription'}"`}
        badge={t(verification?.verificationStatus || 'NOT_STARTED')}
        badgeColor={
          verification?.verificationStatus === 'VERIFIED_BY_PATIENT'
            ? 'bg-emerald-100 text-emerald-800'
            : verification?.verificationStatus === 'NEEDS_CLARIFICATION'
            ? 'bg-amber-100 text-amber-800'
            : 'bg-blue-100 text-blue-800'
        }
        actions={
          <div className="flex items-center gap-2">
            <LanguageSelector />
            <button
              onClick={handleSaveProgress}
              disabled={saving}
              className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition"
            >
              {saving ? 'Saving…' : t('saveProgress')}
            </button>
            <button
              onClick={() => setShowSubmitModal(true)}
              disabled={submitting}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5"
            >
              <span>✓</span> {t('submitReview')}
            </button>
            <Link
              to={`/patient/prescriptions/${id}`}
              className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition"
            >
              ← {t('back')}
            </Link>
          </div>
        }
      />

      {/* Alerts */}
      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
          <span>✅</span>
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-center gap-2">
          <span>⚠️</span>
          <span>{error}</span>
        </div>
      )}

      {/* Progress & Safety Banner */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-4 flex flex-wrap justify-between items-center gap-4">
        <div>
          <span className="text-xs font-bold text-gray-700 block">
            Verification Progress: {reviewedMeds} of {totalMeds} Medicines Reviewed
          </span>
          <div className="w-64 bg-gray-100 h-2 rounded-full overflow-hidden mt-1.5">
            <div
              className={`h-full transition-all duration-300 ${
                reviewedMeds === totalMeds ? 'bg-emerald-500' : 'bg-blue-600'
              }`}
              style={{ width: `${totalMeds > 0 ? (reviewedMeds / totalMeds) * 100 : 0}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="text-gray-500">
            Unclear / Flagged: <strong className="text-amber-600">{unclearCount}</strong>
          </span>
          <span className="text-gray-400">|</span>
          <span className="text-gray-500">
            Status: <strong className="text-gray-900">{t(verification?.verificationStatus || 'NOT_STARTED')}</strong>
          </span>
        </div>
      </div>

      {/* Split Comparison Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Original Prescription Document Viewer */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-5 space-y-3 sticky top-4">
          <div className="flex justify-between items-center border-b border-gray-100 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-base">{isPdf ? '📑' : '🖼️'}</span>
              <h3 className="text-sm font-bold text-gray-900">{t('compareDocument')}</h3>
            </div>
            <span className="text-[11px] text-gray-400 font-medium">
              {prescription?.originalFileName}
            </span>
          </div>

          {loadingBlob ? (
            <div className="py-32 text-center text-xs text-gray-400">Loading original prescription…</div>
          ) : isPdf ? (
            <div className="rounded-xl overflow-hidden border border-gray-200 bg-gray-50 min-h-[600px]">
              <object data={blobUrl} type="application/pdf" className="w-full h-[650px] rounded-xl">
                <p className="p-4 text-xs text-gray-500">PDF document preview.</p>
              </object>
            </div>
          ) : (
            <div className="rounded-xl overflow-hidden bg-black/5 flex items-center justify-center p-2 min-h-[500px]">
              <img
                src={blobUrl}
                alt="Original Document"
                className="max-h-[650px] w-auto object-contain rounded-lg shadow-xs"
              />
            </div>
          )}
        </div>

        {/* Right Column: Interactive Verification Controls */}
        <div className="space-y-6">
          {/* Medicines Review List */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-gray-900 flex items-center justify-between">
              <span>{t('reviewMedicines')} ({totalMeds})</span>
              <span className="text-xs font-normal text-gray-500">
                Confirm readable fields or correct errors
              </span>
            </h3>

            {medicineReviews.map((med, mIdx) => {
              const nameOrig = med.medicineName?.originalValue || 'Medicine'
              const nameCorrected = med.medicineName?.correctedValue
              const isCorrected = med.medicineName?.status === 'CORRECTED'
              const isConfirmed = med.medicineName?.status === 'CONFIRMED'
              const isUnclear = med.medicineName?.status === 'UNCLEAR'
              const isClarify = med.medicineName?.status === 'REQUIRES_DOCTOR_CLARIFICATION'

              return (
                <div
                  key={mIdx}
                  className={`bg-white rounded-2xl border p-5 space-y-4 shadow-xs transition ${
                    isUnclear || isClarify
                      ? 'border-amber-200 bg-amber-50/10'
                      : isConfirmed
                      ? 'border-emerald-200 bg-emerald-50/10'
                      : 'border-gray-200'
                  }`}
                >
                  {/* Medicine Header */}
                  <div className="flex justify-between items-start border-b border-gray-100 pb-3">
                    <div>
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                        Medicine #{mIdx + 1}
                      </span>
                      <h4 className="text-base font-extrabold text-gray-900 flex items-center gap-2 mt-0.5">
                        {nameCorrected || nameOrig}
                        {isCorrected && (
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-800 rounded-md text-[10px] font-bold">
                            {t('CORRECTED')}
                          </span>
                        )}
                        {isConfirmed && (
                          <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md text-[10px] font-bold">
                            {t('CONFIRMED')}
                          </span>
                        )}
                        {(isUnclear || isClarify) && (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 rounded-md text-[10px] font-bold">
                            {t('UNCLEAR')}
                          </span>
                        )}
                      </h4>
                      {isCorrected && (
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          Original AI reading: <code className="bg-gray-100 px-1 rounded">{nameOrig}</code>
                        </p>
                      )}
                    </div>

                    {/* Quick Medicine Confirmation Buttons */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleConfirmField(mIdx, 'medicineName')}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                          isConfirmed
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                        title={t('confirmMatch')}
                      >
                        ✓ Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => startCorrection(mIdx, 'medicineName', nameCorrected || nameOrig)}
                        className="px-2.5 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-semibold transition"
                        title={t('correctText')}
                      >
                        ✏️ Correct
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkUnclear(mIdx, 'medicineName')}
                        className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition ${
                          isUnclear
                            ? 'bg-amber-600 text-white'
                            : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                        }`}
                        title={t('markUnclear')}
                      >
                        ❓ Unclear
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequireClarification(mIdx, 'medicineName')}
                        className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition ${
                          isClarify
                            ? 'bg-purple-600 text-white'
                            : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                        }`}
                        title={t('doctorClarify')}
                      >
                        🩺 Clarify
                      </button>
                    </div>
                  </div>

                  {/* Field Attributes Review Grid */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {/* Strength */}
                    <div className="p-2.5 bg-gray-50 rounded-xl space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-bold text-gray-400 uppercase">Strength</span>
                        <button
                          type="button"
                          onClick={() =>
                            startCorrection(
                              mIdx,
                              'strength',
                              med.strength?.correctedValue || med.strength?.originalValue
                            )
                          }
                          className="text-[10px] text-blue-600 font-semibold hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                      <span className="font-semibold text-gray-900 block">
                        {med.strength?.correctedValue || med.strength?.originalValue || 'Not specified'}
                      </span>
                    </div>

                    {/* Dosage */}
                    <div className="p-2.5 bg-gray-50 rounded-xl space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-bold text-gray-400 uppercase">Dosage</span>
                        <button
                          type="button"
                          onClick={() =>
                            startCorrection(
                              mIdx,
                              'dosage',
                              med.dosage?.correctedValue || med.dosage?.originalValue
                            )
                          }
                          className="text-[10px] text-blue-600 font-semibold hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                      <span className="font-semibold text-gray-900 block">
                        {med.dosage?.correctedValue || med.dosage?.originalValue || 'Not specified'}
                      </span>
                    </div>

                    {/* Frequency */}
                    <div className="p-2.5 bg-gray-50 rounded-xl space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-bold text-gray-400 uppercase">Frequency</span>
                        <button
                          type="button"
                          onClick={() =>
                            startCorrection(
                              mIdx,
                              'frequency',
                              med.frequency?.correctedValue || med.frequency?.originalValue
                            )
                          }
                          className="text-[10px] text-blue-600 font-semibold hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                      <span className="font-semibold text-blue-700 block">
                        {med.frequency?.correctedValue || med.frequency?.originalValue || 'Not specified'}
                      </span>
                    </div>

                    {/* Timing */}
                    <div className="p-2.5 bg-gray-50 rounded-xl space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-bold text-gray-400 uppercase">Timing</span>
                        <button
                          type="button"
                          onClick={() =>
                            startCorrection(
                              mIdx,
                              'timing',
                              med.timing?.correctedValue || med.timing?.originalValue
                            )
                          }
                          className="text-[10px] text-blue-600 font-semibold hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                      <span className="font-semibold text-gray-800 block">
                        {med.timing?.correctedValue || med.timing?.originalValue || 'Not specified'}
                      </span>
                    </div>
                  </div>

                  {/* Flag / Reason */}
                  {med.medicineName?.reason && (
                    <div className="p-2 rounded-lg bg-amber-50 text-[11px] text-amber-800 font-medium">
                      ⚠️ {med.medicineName.reason}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Patient Notes */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-2 shadow-xs text-xs">
            <span className="font-bold text-gray-800 block">Verification Notes / Special Concerns:</span>
            <textarea
              rows={3}
              value={patientNotes}
              onChange={(e) => setPatientNotes(e.target.value)}
              placeholder="e.g. Doctor mentioned taking this after meals; handwriting for dosage was verified with clinic receptionist."
              className="w-full p-3 border border-gray-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            />
          </div>
        </div>
      </div>

      {/* Inline Correction Modal */}
      {editingField && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95 text-xs">
            <h3 className="text-sm font-bold text-gray-900 border-b border-gray-100 pb-2">
              Correct Transcription ({editingField.fieldName})
            </h3>

            <div className="space-y-3">
              <div>
                <label className="text-gray-500 font-medium block mb-1">Corrected Value (from original document):</label>
                <input
                  type="text"
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="w-full p-2.5 border border-gray-300 rounded-xl font-semibold text-sm focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="text-gray-500 font-medium block mb-1">Reason for Correction:</label>
                <input
                  type="text"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="e.g. Handwriting is clearly legible on physical prescription"
                  className="w-full p-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setEditingField(null)}
                className="px-4 py-2 border rounded-xl text-gray-600 hover:bg-gray-50 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveCorrection}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition"
              >
                Save Correction
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Final Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95 text-xs">
            <div className="text-center space-y-2">
              <span className="text-3xl block">📋</span>
              <h3 className="text-base font-bold text-gray-900">{t('reviewSummary')}</h3>
              <p className="text-gray-600 leading-relaxed">
                {unclearCount === 0
                  ? t('allMedicinesConfirmed')
                  : t('unresolvedWarning')}
              </p>
            </div>

            <div className="p-3 bg-gray-50 rounded-xl space-y-1.5 text-xs border border-gray-200">
              <div className="flex justify-between">
                <span>Total Medicines:</span>
                <span className="font-bold">{totalMeds}</span>
              </div>
              <div className="flex justify-between">
                <span>Reviewed Medicines:</span>
                <span className="font-bold text-emerald-700">{reviewedMeds}</span>
              </div>
              <div className="flex justify-between">
                <span>Unresolved / Unclear Items:</span>
                <span className={`font-bold ${unclearCount > 0 ? 'text-amber-700' : 'text-gray-500'}`}>
                  {unclearCount}
                </span>
              </div>
              <div className="flex justify-between pt-1 border-t border-gray-200">
                <span>Resulting Status:</span>
                <span className="font-bold text-blue-700">
                  {unclearCount > 0 ? 'NEEDS_CLARIFICATION' : 'VERIFIED_BY_PATIENT'}
                </span>
              </div>
            </div>

            {/* Healthcare Safety Notice */}
            <p className="text-[11px] text-gray-400 italic text-center">
              Notice: Patient verification confirms transcription fidelity with your document and does not replace professional medical judgment.
            </p>

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                disabled={submitting}
                className="px-4 py-2 border rounded-xl text-gray-600 hover:bg-gray-50 font-semibold"
              >
                Go Back
              </button>
              <button
                type="button"
                onClick={handleSubmitVerification}
                disabled={submitting}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition flex items-center gap-1.5"
              >
                {submitting ? 'Submitting…' : 'Confirm & Proceed to Explanation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
