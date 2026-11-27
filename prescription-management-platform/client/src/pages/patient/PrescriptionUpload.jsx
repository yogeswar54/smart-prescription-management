import { useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { prescriptionService } from '../../services/prescriptionService'
import PageHeader from '../../components/common/PageHeader'

const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'pdf']
const MAX_FILE_SIZE_MB = 10
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024

export default function PrescriptionUpload() {
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  // File state
  const [selectedFile, setSelectedFile] = useState(null)
  const [filePreview, setFilePreview] = useState(null)
  const [dragActive, setDragActive] = useState(false)

  // Optional Metadata Form state
  const [title, setTitle] = useState('')
  const [doctorName, setDoctorName] = useState('')
  const [clinicOrHospital, setClinicOrHospital] = useState('')
  const [prescriptionDate, setPrescriptionDate] = useState(
    () => new Date().toISOString().split('T')[0]
  )
  const [notes, setNotes] = useState('')

  // UI state
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [error, setError] = useState('')
  const [uploadedRx, setUploadedRx] = useState(null)

  function handleFileSelect(file) {
    setError('')
    if (!file) return

    // 1. Check size limit
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError(`The selected file exceeds the maximum allowed size of ${MAX_FILE_SIZE_MB} MB.`)
      return
    }

    // 2. Check empty file
    if (file.size === 0) {
      setError('The selected file is empty. Please select a valid prescription.')
      return
    }

    // 3. Check extension
    const ext = file.name.split('.').pop().toLowerCase()
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setError('This file format is not supported. Please upload a JPG, JPEG, PNG, WEBP, or PDF.')
      return
    }

    setSelectedFile(file)

    // Generate local preview if image
    if (file.type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onload = (e) => setFilePreview(e.target.result)
      reader.readAsDataURL(file)
    } else {
      setFilePreview(null) // PDF: render document badge
    }
  }

  function handleDrag(e) {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  function handleDrop(e) {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0])
    }
  }

  function handleRemoveFile() {
    setSelectedFile(null)
    setFilePreview(null)
    setError('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!selectedFile) {
      setError('Please select a prescription image or PDF to upload.')
      return
    }

    setError('')
    setUploading(true)
    setUploadProgress(0)

    try {
      const formData = new FormData()
      formData.append('prescriptionDocument', selectedFile)
      if (title.trim()) formData.append('title', title.trim())
      if (doctorName.trim()) formData.append('doctorName', doctorName.trim())
      if (clinicOrHospital.trim()) formData.append('clinicOrHospital', clinicOrHospital.trim())
      if (prescriptionDate) formData.append('prescriptionDate', prescriptionDate)
      if (notes.trim()) formData.append('notes', notes.trim())

      const res = await prescriptionService.uploadPrescription(formData, (progress) => {
        setUploadProgress(progress)
      })

      setUploadedRx(res.data.data.prescription)
    } catch (err) {
      const serverMsg =
        err?.response?.data?.message ||
        'Your prescription could not be uploaded. Please check your connection and try again.'
      setError(serverMsg)
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="Upload Prescription"
        subtitle="Securely upload your doctor's handwritten or printed prescription."
        actions={
          <Link
            to="/patient/prescriptions"
            className="text-xs font-semibold px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 transition"
          >
            ← Back to Prescriptions
          </Link>
        }
      />

      {/* Success View */}
      {uploadedRx ? (
        <div className="bg-white rounded-3xl border border-green-100 p-8 text-center space-y-4 shadow-sm animate-in zoom-in-95">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-green-50 text-green-600 flex items-center justify-center text-3xl shadow-xs">
            ✓
          </div>
          <span className="inline-block px-3 py-1 bg-green-50 text-green-800 text-xs font-bold rounded-full uppercase tracking-wider">
            Upload Confirmed
          </span>
          <h2 className="text-2xl font-bold text-gray-900">
            Prescription Uploaded Successfully!
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 max-w-md mx-auto">
            Your document has been verified, encrypted, and stored safely in your private patient vault.
          </p>

          <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 text-xs text-left max-w-md mx-auto space-y-1.5">
            <p>
              <strong className="text-gray-900">Title:</strong> {uploadedRx.title}
            </p>
            <p>
              <strong className="text-gray-900">File Name:</strong> {uploadedRx.originalFileName}
            </p>
            <p>
              <strong className="text-gray-900">Size:</strong> {uploadedRx.fileSizeFormatted}
            </p>
            <p>
              <strong className="text-gray-900">Status:</strong>{' '}
              <span className="text-amber-700 font-semibold">Not Processed (Phase 5 OCR)</span>
            </p>
          </div>

          <div className="pt-4 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => navigate(`/patient/prescriptions/${uploadedRx.id}`)}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
            >
              View Uploaded Document →
            </button>
            <Link
              to="/patient/prescriptions"
              className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition"
            >
              Back to My Prescriptions
            </Link>
          </div>
        </div>
      ) : (
        /* Upload Form */
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Error Message */}
          {error && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-base">⚠️</span>
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError('')}
                className="text-red-500 hover:text-red-700 font-bold ml-2"
              >
                ✕
              </button>
            </div>
          )}

          {/* Section A: Drag and Drop Upload Area */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-4">
            <div className="flex justify-between items-center">
              <label className="text-sm font-bold text-gray-900">
                Prescription Document <span className="text-red-500">*</span>
              </label>
              <span className="text-[11px] font-semibold text-gray-400">
                Max {MAX_FILE_SIZE_MB} MB
              </span>
            </div>

            {!selectedFile ? (
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`py-12 px-6 rounded-2xl border-2 border-dashed text-center cursor-pointer transition ${
                  dragActive
                    ? 'border-blue-500 bg-blue-50/60'
                    : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => handleFileSelect(e.target.files[0])}
                  className="hidden"
                />
                <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center text-2xl shadow-2xs">
                  📁
                </div>
                <h4 className="text-sm font-bold text-gray-800">
                  Drag and drop your prescription here
                </h4>
                <p className="text-xs text-gray-500 mt-1">
                  or <span className="text-blue-600 font-semibold underline">browse from your computer</span>
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-1.5 text-[11px] font-semibold text-gray-400">
                  <span className="px-2 py-0.5 rounded-md bg-gray-100">JPG</span>
                  <span className="px-2 py-0.5 rounded-md bg-gray-100">JPEG</span>
                  <span className="px-2 py-0.5 rounded-md bg-gray-100">PNG</span>
                  <span className="px-2 py-0.5 rounded-md bg-gray-100">WEBP</span>
                  <span className="px-2 py-0.5 rounded-md bg-gray-100">PDF</span>
                </div>
              </div>
            ) : (
              /* Selected File Preview Box */
              <div className="p-4 rounded-2xl border border-gray-200 bg-gray-50/60 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                      {selectedFile.name.endsWith('.pdf') ? 'PDF' : 'IMG'}
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-xs font-bold text-gray-900 truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-gray-500">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Ready to upload
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveFile}
                    disabled={uploading}
                    className="text-xs font-semibold text-red-600 hover:text-red-700 px-2.5 py-1 rounded-lg hover:bg-red-50 transition"
                  >
                    Remove
                  </button>
                </div>

                {/* Visual Thumbnail for Images */}
                {filePreview && (
                  <div className="mt-2 rounded-xl overflow-hidden border border-gray-200 max-h-56 bg-black/5 flex items-center justify-center">
                    <img
                      src={filePreview}
                      alt="Prescription Preview"
                      className="max-h-56 object-contain"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section B: Optional Prescription Metadata */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Prescription Details (Optional)</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Add optional notes or physician information to help organize your records.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Cardiology Visit Prescription"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={uploading}
                  className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Prescription Date
                </label>
                <input
                  type="date"
                  value={prescriptionDate}
                  onChange={(e) => setPrescriptionDate(e.target.value)}
                  disabled={uploading}
                  className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Doctor's Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Dr. A. K. Sharma"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  disabled={uploading}
                  className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block font-medium text-gray-700 mb-1">
                  Hospital / Clinic Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. City General Hospital"
                  value={clinicOrHospital}
                  onChange={(e) => setClinicOrHospital(e.target.value)}
                  disabled={uploading}
                  className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium text-gray-700 mb-1">
                  Additional Notes
                </label>
                <textarea
                  rows="3"
                  placeholder="e.g. Prescribed after consultation for hypertension. Follow up in 30 days."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={uploading}
                  className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section C: Upload Progress Bar */}
          {uploading && (
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-2">
              <div className="flex justify-between items-center text-xs font-semibold text-blue-900">
                <span>Uploading and validating document…</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="w-full bg-blue-200/60 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Submit Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Link
              to="/patient/prescriptions"
              className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-600 hover:bg-gray-50 transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={!selectedFile || uploading}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-xs transition flex items-center gap-2"
            >
              {uploading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Uploading Document…</span>
                </>
              ) : (
                <span>Upload Prescription</span>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
