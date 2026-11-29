import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { prescriptionService } from '../../services/prescriptionService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'

export default function PrescriptionDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [prescription, setPrescription] = useState(null)
  const [blobUrl, setBlobUrl] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadingFile, setLoadingFile] = useState(true)
  const [error, setError] = useState('')
  const [fileError, setFileError] = useState('')
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // 1. Fetch prescription metadata
  useEffect(() => {
    async function fetchDetails() {
      try {
        setLoading(true)
        setError('')
        const res = await prescriptionService.getPrescriptionById(id)
        setPrescription(res.data.data.prescription)
      } catch (err) {
        setError(
          err?.response?.data?.message ||
            'Could not load prescription details. The document may not exist or you may not have permission to view it.'
        )
      } finally {
        setLoading(false)
      }
    }
    fetchDetails()
  }, [id])

  // 2. Fetch authenticated private file blob for preview
  useEffect(() => {
    let currentBlobUrl = null

    async function loadFileBlob() {
      try {
        setLoadingFile(true)
        setFileError('')
        const res = await prescriptionService.getPrescriptionFileBlob(id, false)
        const url = URL.createObjectURL(res.data)
        currentBlobUrl = url
        setBlobUrl(url)
      } catch {
        setFileError('Could not render document preview. You can still download the original file.')
      } finally {
        setLoadingFile(false)
      }
    }

    if (id) {
      loadFileBlob()
    }

    return () => {
      if (currentBlobUrl) {
        URL.revokeObjectURL(currentBlobUrl)
      }
    }
  }, [id])

  async function handleDownload() {
    try {
      const res = await prescriptionService.getPrescriptionFileBlob(id, true)
      const downloadUrl = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = downloadUrl
      a.download = prescription?.originalFileName || `prescription_${id}`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(downloadUrl)
    } catch {
      alert('Could not download prescription document.')
    }
  }

  async function handleDelete() {
    try {
      setDeleting(true)
      await prescriptionService.deletePrescription(id)
      navigate('/patient/prescriptions', { replace: true })
    } catch (err) {
      alert(err?.response?.data?.message || 'Could not delete prescription.')
      setDeleting(false)
      setShowDeleteModal(false)
    }
  }

  if (loading) {
    return <LoadingState message="Loading prescription document…" />
  }

  if (error || !prescription) {
    return (
      <div className="max-w-2xl mx-auto py-12">
        <ErrorState
          title="Prescription Not Accessible"
          message={error || 'Document not found.'}
          onRetry={() => window.location.reload()}
        />
        <div className="mt-4 text-center">
          <Link
            to="/patient/prescriptions"
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            ← Return to My Prescriptions
          </Link>
        </div>
      </div>
    )
  }

  const isPdf =
    prescription.mimeType === 'application/pdf' ||
    (prescription.fileExtension && prescription.fileExtension.toLowerCase() === '.pdf')

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header & Navigation */}
      <PageHeader
        title={prescription.title || 'Prescription Document'}
        subtitle={`Uploaded on ${new Date(prescription.createdAt).toLocaleDateString()}`}
        badge="Private Document"
        badgeColor="bg-blue-50 text-blue-700"
        actions={
          <div className="flex items-center gap-2">
            <Link
              to={`/patient/prescriptions/${id}/verify`}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5"
            >
              <span>✓</span> Verify Details
            </Link>
            <Link
              to={`/patient/prescriptions/${id}/explanation`}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5"
            >
              <span>🌐</span> Multilingual Explanation
            </Link>
            <Link
              to={`/patient/medication-schedule/create/${id}`}
              className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5"
            >
              <span>⏰</span> Create Schedule
            </Link>
            <Link
              to={`/patient/prescriptions/${id}/analysis`}
              className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-1.5"
            >
              <span>⚡</span> AI Extraction
            </Link>
            <button
              onClick={handleDownload}
              className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition flex items-center gap-1"
            >
              <span>⬇️</span> Download
            </button>
            <button
              onClick={() => setShowDeleteModal(true)}
              className="px-3 py-2 bg-gray-100 hover:bg-red-50 text-gray-600 hover:text-red-600 rounded-xl text-xs font-semibold transition"
            >
              Delete
            </button>
            <Link
              to="/patient/prescriptions"
              className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition"
            >
              ← Back
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 spans): Secure Document Viewer */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <span className="text-base">{isPdf ? '📑' : '🖼️'}</span>
              <h3 className="text-sm font-bold text-gray-900">Original Document Preview</h3>
            </div>
            <span className="text-[11px] font-semibold text-gray-400">
              {prescription.originalFileName} ({prescription.fileSizeFormatted})
            </span>
          </div>

          {loadingFile ? (
            <div className="py-24 text-center">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-xs text-gray-500 font-medium">Decrypting and streaming document…</p>
            </div>
          ) : fileError ? (
            <div className="py-16 text-center text-xs space-y-3">
              <p className="text-gray-500">{fileError}</p>
              <button
                onClick={handleDownload}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold"
              >
                Download to View
              </button>
            </div>
          ) : isPdf ? (
            /* PDF Document Viewer */
            <div className="rounded-xl overflow-hidden border border-gray-200 bg-gray-50 min-h-[550px]">
              <object
                data={blobUrl}
                type="application/pdf"
                className="w-full h-[600px] rounded-xl"
              >
                <div className="py-20 text-center text-xs space-y-3">
                  <p className="text-gray-600 font-semibold">
                    PDF document ready for viewing.
                  </p>
                  <button
                    onClick={handleDownload}
                    className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold"
                  >
                    Open / Download PDF
                  </button>
                </div>
              </object>
            </div>
          ) : (
            /* Image Document Viewer */
            <div className="rounded-xl overflow-hidden border border-gray-100 bg-black/5 flex items-center justify-center p-3">
              <img
                src={blobUrl}
                alt={prescription.title}
                className="max-h-[600px] w-auto object-contain rounded-lg shadow-sm"
              />
            </div>
          )}
        </div>

        {/* Right Column: Metadata & Phase 5 Notice */}
        <div className="space-y-6">
          {/* Metadata Card */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-4">
            <h3 className="text-sm font-bold text-gray-900 pb-2 border-b border-gray-100">
              Prescription Metadata
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-gray-400 font-semibold block text-[10px] uppercase">
                  Doctor's Name
                </span>
                <span className="text-gray-900 font-bold text-sm block mt-0.5">
                  {prescription.doctorName || 'Not specified'}
                </span>
              </div>

              <div>
                <span className="text-gray-400 font-semibold block text-[10px] uppercase">
                  Hospital / Clinic
                </span>
                <span className="text-gray-900 font-semibold block mt-0.5">
                  {prescription.clinicOrHospital || 'Not specified'}
                </span>
              </div>

              <div>
                <span className="text-gray-400 font-semibold block text-[10px] uppercase">
                  Prescription Date
                </span>
                <span className="text-gray-800 block mt-0.5">
                  {prescription.prescriptionDate
                    ? new Date(prescription.prescriptionDate).toLocaleDateString()
                    : 'Not specified'}
                </span>
              </div>

              <div>
                <span className="text-gray-400 font-semibold block text-[10px] uppercase">
                  Upload Date
                </span>
                <span className="text-gray-800 block mt-0.5">
                  {prescription.createdAt
                    ? new Date(prescription.createdAt).toLocaleString()
                    : '—'}
                </span>
              </div>

              <div>
                <span className="text-gray-400 font-semibold block text-[10px] uppercase">
                  Document Size
                </span>
                <span className="text-gray-800 block mt-0.5">
                  {prescription.fileSizeFormatted} ({prescription.mimeType})
                </span>
              </div>

              {prescription.notes && (
                <div className="pt-2 border-t border-gray-100">
                  <span className="text-gray-400 font-semibold block text-[10px] uppercase mb-1">
                    Patient Notes
                  </span>
                  <p className="text-gray-700 bg-gray-50 p-2.5 rounded-xl border border-gray-100 leading-relaxed">
                    {prescription.notes}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* AI Intelligence Card */}
          <div className="p-5 rounded-2xl bg-white border border-indigo-100 shadow-xs text-xs space-y-3">
            <div className="flex justify-between items-center">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[10px] uppercase">
                <span>⚡</span> AI Intelligence
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  prescription.processingStatus === 'EXTRACTION_COMPLETED'
                    ? 'bg-emerald-50 text-emerald-700'
                    : prescription.processingStatus === 'REVIEW_REQUIRED'
                    ? 'bg-amber-50 text-amber-700'
                    : prescription.processingStatus === 'PROCESSING'
                    ? 'bg-blue-50 text-blue-700 animate-pulse'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {prescription.processingStatus || 'NOT_STARTED'}
              </span>
            </div>

            <h4 className="font-bold text-gray-900 text-sm">
              OCR & Medicine Extraction
            </h4>

            <p className="text-gray-600 leading-relaxed">
              {prescription.processingStatus === 'EXTRACTION_COMPLETED'
                ? 'Document text has been extracted and medicines identified.'
                : prescription.processingStatus === 'REVIEW_REQUIRED'
                ? 'Information extracted with clinical safety flags requiring pharmacist or doctor review.'
                : prescription.processingStatus === 'PROCESSING'
                ? 'AI microservice is currently processing document lines and recognizing medications…'
                : 'Extract text, recognize doctor instructions, and identify prescribed medicines using AI.'}
            </p>

            <Link
              to={`/patient/prescriptions/${id}/analysis`}
              className="w-full inline-flex justify-center items-center gap-1.5 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition shadow-xs text-center"
            >
              <span>🔍</span>
              <span>
                {prescription.processingStatus === 'NOT_STARTED'
                  ? 'Run AI Analysis'
                  : 'View AI Analysis & Medicines'}
              </span>
            </Link>
          </div>

          {/* Phase 6 Verification & Multilingual Explanation Card */}
          <div className="p-5 rounded-2xl bg-white border border-emerald-100 shadow-xs text-xs space-y-3">
            <div className="flex justify-between items-center">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-bold text-[10px] uppercase">
                <span>✓</span> Verification & Explanations
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  prescription.verificationStatus === 'VERIFIED_BY_PATIENT'
                    ? 'bg-emerald-100 text-emerald-800'
                    : prescription.verificationStatus === 'NEEDS_CLARIFICATION'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {prescription.verificationStatus || 'NOT_STARTED'}
              </span>
            </div>

            <h4 className="font-bold text-gray-900 text-sm">
              Patient Review & Multilingual Guides
            </h4>

            <p className="text-gray-600 leading-relaxed">
              Verify AI-transcribed medicines against your original document and read simple explanations in Telugu, Hindi, Tamil, Kannada, Malayalam, or English.
            </p>

            <div className="flex flex-col gap-2 pt-1">
              <Link
                to={`/patient/prescriptions/${id}/verify`}
                className="w-full inline-flex justify-center items-center gap-1.5 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition shadow-xs text-center"
              >
                <span>✏️</span>
                <span>Verify Prescription Details</span>
              </Link>
              <Link
                to={`/patient/prescriptions/${id}/explanation`}
                className="w-full inline-flex justify-center items-center gap-1.5 py-2 px-4 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl font-bold transition text-center"
              >
                <span>🌐</span>
                <span>View Multilingual Explanation</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
            <div className="text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-red-50 text-red-600 flex items-center justify-center text-2xl mb-2">
                🗑️
              </div>
              <h3 className="text-base font-bold text-gray-900">Delete Prescription?</h3>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                This will permanently delete the prescription document and remove its record from your patient account. This action cannot be undone.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleting}
                className="px-4 py-2 border rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5"
              >
                {deleting ? 'Deleting…' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
