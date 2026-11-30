import { useState, useEffect, useCallback } from 'react'
import { doctorService } from '../../services/doctorService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

export default function AdminDoctors() {
  const [doctors, setDoctors] = useState([])
  const [loading, setLoading] = useState(true)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [feedback, setFeedback] = useState('')

  const loadDoctors = useCallback(async () => {
    try {
      setLoading(true)
      const res = await doctorService.adminListDoctors()
      setDoctors(res.data.data.doctors || [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDoctors()
  }, [loadDoctors])

  async function handleApprove(id) {
    await doctorService.adminApproveDoctor(id)
    setFeedback('Doctor approved successfully.')
    await loadDoctors()
  }

  async function handleReject() {
    if (!rejectTarget || !rejectReason.trim()) return
    await doctorService.adminRejectDoctor(rejectTarget, rejectReason.trim())
    setRejectTarget(null)
    setRejectReason('')
    setFeedback('Doctor registration rejected.')
    await loadDoctors()
  }

  async function handleSuspend(id) {
    await doctorService.adminSuspendDoctor(id, 'Suspended by administrator')
    setFeedback('Doctor suspended.')
    await loadDoctors()
  }

  async function handleViewDoc(doctorId, doc) {
    try {
      const res = await doctorService.adminGetDoctorDocumentBlob(doctorId, doc._id)
      const url = URL.createObjectURL(res.data)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch {
      alert('Could not open verification document.')
    }
  }

  if (loading) return <LoadingState message="Loading doctor applications..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title="Doctor Management & Verification"
        subtitle="Review medical credentials, inspect private verification documents, and approve or reject doctor accounts."
      />

      {feedback && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs font-semibold text-green-800">
          ✅ {feedback}
        </div>
      )}

      {doctors.length === 0 ? (
        <EmptyState icon="🩺" title="No doctors registered yet" subtitle="Doctor applications will appear here for review." />
      ) : (
        <div className="space-y-4">
          {doctors.map((d) => {
            const status = d.profile?.approvalStatus || d.accountStatus
            return (
              <div key={d.id} className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">Dr. {d.name}</h3>
                    <p className="text-xs text-gray-500">
                      {d.email} · Reg#: <strong>{d.profile?.medicalRegistrationNumber}</strong>
                    </p>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {d.profile?.qualification} · {d.profile?.specialization} · {d.profile?.yearsOfExperience} yrs · {d.profile?.hospitalName}
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 self-start">
                    {status}
                  </span>
                </div>

                {d.profile?.verificationDocuments?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {d.profile.verificationDocuments.map((doc) => (
                      <button
                        key={doc._id}
                        onClick={() => handleViewDoc(d.id, doc)}
                        className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold"
                      >
                        📄 {doc.docType}: {doc.originalFileName}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {status !== 'APPROVED' && (
                    <button
                      onClick={() => handleApprove(d.id)}
                      className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold"
                    >
                      Approve Doctor
                    </button>
                  )}
                  {status === 'PENDING_APPROVAL' && (
                    <button
                      onClick={() => setRejectTarget(d.id)}
                      className="px-4 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-xs font-bold"
                    >
                      Reject
                    </button>
                  )}
                  {status === 'APPROVED' && (
                    <button
                      onClick={() => handleSuspend(d.id)}
                      className="px-4 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg text-xs font-bold"
                    >
                      Suspend
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-sm font-bold text-gray-900">Reject Doctor Registration</h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter reason for rejection..."
              className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRejectTarget(null)} className="px-4 py-2 bg-gray-100 rounded-xl text-xs font-semibold">
                Cancel
              </button>
              <button onClick={handleReject} className="px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-bold">
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
