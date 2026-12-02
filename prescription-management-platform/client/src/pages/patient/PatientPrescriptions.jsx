import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { prescriptionService } from '../../services/prescriptionService'
import PageHeader from '../../components/common/PageHeader'
import EmptyState from '../../components/common/EmptyState'
import ErrorState from '../../components/common/ErrorState'

export default function PatientPrescriptions() {
  const [prescriptions, setPrescriptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [error, setError] = useState('')

  const loadPrescriptions = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const res = await prescriptionService.getMyPrescriptions()
      const results = res.data?.data?.prescriptions
      if (!Array.isArray(results)) {
        throw new Error('The prescription list returned incomplete data.')
      }
      setPrescriptions(results)
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load your prescriptions. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPrescriptions()
  }, [loadPrescriptions])

  const filtered = prescriptions.filter((rx) => {
    const q = searchTerm.toLowerCase()
    return (
      (rx.title && rx.title.toLowerCase().includes(q)) ||
      (rx.doctorName && rx.doctorName.toLowerCase().includes(q)) ||
      (rx.clinicOrHospital && rx.clinicOrHospital.toLowerCase().includes(q)) ||
      (rx.originalFileName && rx.originalFileName.toLowerCase().includes(q))
    )
  })

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="My Prescriptions"
        subtitle="Manage and view your doctor-prescribed documents stored in your private medical vault."
        actions={
          <Link
            to="/patient/prescriptions/upload"
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition inline-flex items-center gap-1.5"
          >
            <span>+</span> Upload Prescription
          </Link>
        }
      />

      {/* Search Bar & Stats */}
      {prescriptions.length > 0 && (
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div className="relative w-full sm:w-80">
            <span className="absolute left-3 top-2.5 text-gray-400 text-xs">🔍</span>
            <input
              type="text"
              placeholder="Search by title, doctor, clinic…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-4 py-2 border rounded-xl text-xs focus:ring-2 focus:ring-blue-500 outline-none bg-white"
            />
          </div>
          <span className="text-xs text-gray-500 font-medium">
            Showing {filtered.length} of {prescriptions.length} document{prescriptions.length !== 1 ? 's' : ''}
          </span>
        </div>
      )}

      {/* Main Content Grid */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-gray-500 font-medium">Loading your prescriptions…</p>
        </div>
      ) : error ? (
        <ErrorState title="Prescriptions unavailable" message={error} onRetry={loadPrescriptions} />
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-100 shadow-xs p-8">
          <EmptyState
            icon="📄"
            title="No prescriptions uploaded yet"
            description="Upload your doctor's handwritten or printed prescription image (JPG, PNG, WEBP) or PDF document to keep all your medical records in one secure place."
            actionLabel="Upload First Prescription"
            onAction={() => (window.location.href = '/patient/prescriptions/upload')}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((rx) => (
            <div
              key={rx.id}
              className="bg-white rounded-2xl border border-gray-100 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                {/* Header: Title & Format Badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 font-extrabold text-xs flex items-center justify-center shrink-0 uppercase">
                      {rx.fileExtension ? rx.fileExtension.replace('.', '') : 'DOC'}
                    </div>
                    <div className="overflow-hidden">
                      <h3 className="font-bold text-gray-900 text-sm truncate" title={rx.title}>
                        {rx.title || 'Prescription Document'}
                      </h3>
                      <p className="text-[11px] text-gray-400 truncate">
                        {rx.originalFileName}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Metadata Details */}
                <div className="space-y-1.5 text-xs text-gray-600 pt-1 border-t border-gray-50">
                  <p className="flex items-center justify-between">
                    <span className="text-gray-400">Doctor:</span>
                    <span className="font-semibold text-gray-800 truncate max-w-[170px]">
                      {rx.doctorName || 'Not specified'}
                    </span>
                  </p>
                  <p className="flex items-center justify-between">
                    <span className="text-gray-400">Clinic / Hospital:</span>
                    <span className="font-semibold text-gray-800 truncate max-w-[170px]">
                      {rx.clinicOrHospital || 'Not specified'}
                    </span>
                  </p>
                  <p className="flex items-center justify-between">
                    <span className="text-gray-400">Prescribed On:</span>
                    <span className="text-gray-700">
                      {rx.prescriptionDate
                        ? new Date(rx.prescriptionDate).toLocaleDateString()
                        : '—'}
                    </span>
                  </p>
                  <p className="flex items-center justify-between">
                    <span className="text-gray-400">Uploaded On:</span>
                    <span className="text-gray-700">
                      {rx.createdAt ? new Date(rx.createdAt).toLocaleDateString() : '—'}
                    </span>
                  </p>
                  <p className="flex items-center justify-between">
                    <span className="text-gray-400">File Size:</span>
                    <span className="text-gray-700 font-medium">
                      {rx.fileSizeFormatted || `${rx.fileSize} B`}
                    </span>
                  </p>
                </div>
              </div>

              {/* Status and Action */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  Not Processed (Phase 5 OCR)
                </span>
                <Link
                  to={`/patient/prescriptions/${rx.id}`}
                  className="text-xs font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                >
                  View Document →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
