import { useState, useEffect, useCallback } from 'react'
import { doctorService } from '../../services/doctorService'
import { useLanguage } from '../../context/LanguageContext'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

export default function DoctorPatients() {
  const { t } = useLanguage()
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)

  const loadPatients = useCallback(async () => {
    try {
      setLoading(true)
      const res = await doctorService.getMyPatients()
      setPatients(res.data.data.patients || [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPatients()
  }, [loadPatients])

  if (loading) return <LoadingState message="Loading your consulted patients..." />

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('myPatients') || 'My Patients'}
        subtitle="Patients who have authorized consultations with you."
      />

      {patients.length === 0 ? (
        <EmptyState
          icon="👥"
          title="No patients yet"
          subtitle="Accepted or completed consultation patients will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {patients.map((p) => (
            <div key={p.id} className="bg-white border border-gray-200 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-gray-900">{p.name}</h4>
                <span className="px-2 py-0.5 bg-teal-50 text-teal-700 rounded-full text-[10px] font-bold">
                  {p.totalConsultations} consultation(s)
                </span>
              </div>
              <p className="text-xs text-gray-500">Language: {(p.preferredLanguage || 'en').toUpperCase()}</p>
              <p className="text-[11px] text-gray-400">
                Last Status: {p.lastConsultationStatus} · {new Date(p.lastConsultationDate).toLocaleDateString('en-IN')}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
