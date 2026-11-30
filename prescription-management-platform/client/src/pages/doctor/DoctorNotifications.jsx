import { useState, useEffect, useCallback } from 'react'
import { doctorService } from '../../services/doctorService'
import { useLanguage } from '../../context/LanguageContext'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import EmptyState from '../../components/common/EmptyState'

export default function DoctorNotifications() {
  const { t } = useLanguage()
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true)
      const res = await doctorService.getNotifications()
      setNotifications(res.data.data.notifications || [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  if (loading) return <LoadingState message="Loading notifications..." />

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageHeader
        title={t('doctorNotifications') || 'Notifications'}
        subtitle="Consultation alerts and account updates."
      />
      {notifications.length === 0 ? (
        <EmptyState icon="🔔" title="No notifications" subtitle="You are all caught up." />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div key={n._id} className="bg-white border border-gray-200 rounded-xl p-4 text-xs">
              <p className="font-bold text-gray-900">{n.title}</p>
              <p className="text-gray-600 mt-1">{n.message}</p>
              <p className="text-[10px] text-gray-400 mt-1">{new Date(n.createdAt).toLocaleString('en-IN')}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
