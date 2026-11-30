import { useState, useEffect, useCallback } from 'react'
import { useLanguage } from '../../context/LanguageContext'
import { doctorService } from '../../services/doctorService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'
import EmptyState from '../../components/common/EmptyState'

export default function DoctorConsultations({ historyOnly = false }) {
  const { t } = useLanguage()
  const [consultations, setConsultations] = useState([])
  const [selected, setSelected] = useState(null)
  const [authorizedPrescriptions, setAuthorizedPrescriptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [noteText, setNoteText] = useState('')
  const [rejectReason, setRejectReason] = useState('')
  const [rejectTargetId, setRejectTargetId] = useState(null)
  const [feedback, setFeedback] = useState('')

  const loadConsultations = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      const params = historyOnly ? { status: 'COMPLETED' } : {}
      const res = await doctorService.getConsultations(params)
      setConsultations(res.data.data.consultations || [])
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load consultations.')
    } finally {
      setLoading(false)
    }
  }, [historyOnly])

  useEffect(() => {
    loadConsultations()
  }, [loadConsultations])

  async function openDetails(id) {
    try {
      const res = await doctorService.getConsultationById(id)
      setSelected(res.data.data.consultation)
      setAuthorizedPrescriptions(res.data.data.authorizedPrescriptions || [])
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load consultation details.')
    }
  }

  async function handleStatus(id, status, reason = '') {
    try {
      setFeedback('')
      await doctorService.updateConsultationStatus(id, status, reason)
      setRejectTargetId(null)
      setRejectReason('')
      setFeedback(`Consultation updated to ${status}.`)
      await loadConsultations()
      if (selected && selected._id === id) {
        await openDetails(id)
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not update consultation status.')
    }
  }

  async function handleAddNote(e) {
    e.preventDefault()
    if (!selected || !noteText.trim()) return
    try {
      await doctorService.addConsultationNote(selected._id, noteText.trim())
      setNoteText('')
      await openDetails(selected._id)
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not add note.')
    }
  }

  async function handleOpenDoc(consultationId, doc) {
    try {
      const res = await doctorService.getConsultationDocumentBlob(consultationId, doc._id)
      const url = URL.createObjectURL(res.data)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch {
      alert('Could not open supporting document.')
    }
  }

  if (loading) return <LoadingState message="Loading consultations..." />
  if (error && consultations.length === 0) return <ErrorState message={error} onRetry={loadConsultations} />

  return (
    <div className="space-y-6">
      <PageHeader
        title={historyOnly ? (t('consultationHistory') || 'Consultation History') : (t('consultationRequests') || 'Consultation Requests')}
        subtitle={historyOnly ? 'Completed patient consultations and clinical notes.' : 'Review patient concerns, authorized documents, and update consultation status.'}
      />

      {feedback && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs font-semibold text-green-800">
          ✅ {feedback}
        </div>
      )}

      {consultations.length === 0 ? (
        <EmptyState
          icon="🩺"
          title={historyOnly ? 'No completed consultations yet' : 'No consultation requests'}
          subtitle="Consultations assigned to you will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            {consultations.map((c) => (
              <div
                key={c._id}
                className={`bg-white border rounded-2xl p-4 space-y-3 cursor-pointer transition ${
                  selected?._id === c._id ? 'border-teal-500 ring-2 ring-teal-100' : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => openDetails(c._id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-gray-900">{c.patient?.name || 'Patient'}</h4>
                    <p className="text-[11px] text-gray-500">
                      Mode: {c.preferredMode} · Lang: {(c.preferredLanguage || 'en').toUpperCase()} · {new Date(c.createdAt).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700">
                    {c.status}
                  </span>
                </div>
                <p className="text-xs text-gray-700">{c.symptoms}</p>

                {!historyOnly && (
                  <div className="flex flex-wrap gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                    {c.status === 'REQUESTED' && (
                      <>
                        <button
                          onClick={() => handleStatus(c._id, 'ACCEPTED')}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => setRejectTargetId(c._id)}
                          className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 rounded-lg text-xs font-bold"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {c.status === 'ACCEPTED' && (
                      <button
                        onClick={() => handleStatus(c._id, 'IN_PROGRESS')}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
                      >
                        Start Consultation
                      </button>
                    )}
                    {['ACCEPTED', 'IN_PROGRESS'].includes(c.status) && (
                      <button
                        onClick={() => handleStatus(c._id, 'COMPLETED')}
                        className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold"
                      >
                        Mark Completed
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Detail Panel */}
          <div className="bg-white border border-gray-200 rounded-2xl p-5">
            {!selected ? (
              <p className="text-xs text-gray-500 text-center py-12">
                Select a consultation on the left to inspect symptoms, authorized documents, and clinical notes.
              </p>
            ) : (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-gray-900">{selected.patient?.name}</h3>
                  <p className="text-xs text-gray-500">Status: <strong>{selected.status}</strong></p>
                </div>

                <div className="bg-gray-50 rounded-xl p-3 text-xs space-y-1">
                  <p className="font-bold text-gray-700">Submitted Symptoms / Concerns:</p>
                  <p className="text-gray-800">{selected.symptoms}</p>
                  {selected.additionalNotes && (
                    <p className="text-gray-600 pt-1"><strong>Additional Notes:</strong> {selected.additionalNotes}</p>
                  )}
                </div>

                {selected.supportingDocuments?.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-gray-700 mb-1.5">Authorized Supporting Documents:</p>
                    <div className="flex flex-wrap gap-2">
                      {selected.supportingDocuments.map((doc) => (
                        <button
                          key={doc._id}
                          onClick={() => handleOpenDoc(selected._id, doc)}
                          className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold"
                        >
                          📄 {doc.originalFileName}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selected.consentToSharePrescriptions && authorizedPrescriptions.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-gray-700 mb-1.5">Patient-Authorized Prescriptions:</p>
                    <div className="space-y-2">
                      {authorizedPrescriptions.map((p) => (
                        <div key={p._id} className="border border-gray-200 rounded-xl p-2.5 text-xs">
                          <p className="font-semibold text-gray-900">{p.title}</p>
                          <p className="text-[11px] text-gray-500">
                            {p.sourceType} · {p.extractedMedicines?.length || 0} medicine(s)
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Doctor Notes */}
                <div className="border-t border-gray-100 pt-3 space-y-2">
                  <p className="text-xs font-bold text-gray-700">Consultation Notes:</p>
                  {(selected.doctorNotes || []).map((n) => (
                    <div key={n._id} className="bg-teal-50 border border-teal-100 rounded-xl p-2.5 text-xs text-teal-900">
                      <p>{n.noteText}</p>
                      <p className="text-[10px] text-teal-600 mt-1">{new Date(n.createdAt).toLocaleString('en-IN')}</p>
                    </div>
                  ))}
                  <form onSubmit={handleAddNote} className="flex gap-2 pt-1">
                    <input
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Add clinical observation note..."
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-xl text-xs"
                    />
                    <button type="submit" className="px-4 py-2 bg-teal-600 text-white rounded-xl text-xs font-bold">
                      Save Note
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTargetId && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-sm font-bold text-gray-900">Reject Consultation Request</h3>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Provide a clear reason for rejecting this request..."
              className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRejectTargetId(null)} className="px-4 py-2 bg-gray-100 rounded-xl text-xs font-semibold">
                Cancel
              </button>
              <button
                onClick={() => handleStatus(rejectTargetId, 'REJECTED', rejectReason)}
                className="px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-bold"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
