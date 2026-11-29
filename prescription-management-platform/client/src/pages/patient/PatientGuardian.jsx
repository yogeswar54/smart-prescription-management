import { useState, useEffect, useCallback } from 'react'
import { useLanguage } from '../../context/LanguageContext'
import { guardianService } from '../../services/guardianService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'
import ErrorState from '../../components/common/ErrorState'

export default function PatientGuardian() {
  const { t } = useLanguage()

  const [guardian, setGuardian] = useState(null)
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [feedback, setFeedback] = useState('')

  const [form, setForm] = useState({
    guardianName: '',
    guardianPhone: '',
    guardianEmail: '',
    preferredNotificationChannel: 'IN_APP',
    notificationEnabled: false,
    consentGiven: false,
  })

  const loadGuardianData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const [gRes, nRes] = await Promise.all([
        guardianService.getGuardian(),
        guardianService.getGuardianNotifications({ limit: 15 }),
      ])
      const g = gRes.data.data?.guardian
      setGuardian(g)
      setNotifications(nRes.data.data?.notifications || [])
      if (g) {
        setForm({
          guardianName: g.guardianName || '',
          guardianPhone: g.guardianPhone || '',
          guardianEmail: g.guardianEmail || '',
          preferredNotificationChannel: g.preferredNotificationChannel || 'IN_APP',
          notificationEnabled: Boolean(g.notificationEnabled),
          consentGiven: Boolean(g.consentGiven),
        })
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load guardian settings.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadGuardianData()
  }, [loadGuardianData])

  async function handleSaveGuardian(e) {
    e.preventDefault()
    try {
      setSaving(true)
      setError(null)
      setFeedback('')
      if (guardian) {
        const res = await guardianService.updateGuardian(form)
        setGuardian(res.data.data.guardian)
        setFeedback(t('guardianUpdated') || 'Guardian settings updated successfully.')
      } else {
        const res = await guardianService.createGuardian(form)
        setGuardian(res.data.data.guardian)
        setFeedback(t('guardianSaved') || 'Guardian added successfully.')
      }
      await loadGuardianData()
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save guardian settings.')
    } finally {
      setSaving(false)
    }
  }

  async function handleConsentToggle(grant) {
    try {
      setSaving(true)
      setError(null)
      setFeedback('')
      const res = await guardianService.updateConsent(grant, grant)
      setGuardian(res.data.data.guardian)
      setFeedback(
        grant
          ? (t('consentGrantedMsg') || 'Guardian notification consent granted.')
          : (t('consentRevokedMsg') || 'Guardian notification consent revoked. Pending notifications cancelled.')
      )
      await loadGuardianData()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update consent.')
    } finally {
      setSaving(false)
    }
  }

  async function handleRemoveGuardian() {
    if (!window.confirm(t('confirmRemoveGuardian') || 'Remove guardian and cancel any pending guardian notifications?')) {
      return
    }
    try {
      setSaving(true)
      setError(null)
      await guardianService.removeGuardian()
      setGuardian(null)
      setForm({
        guardianName: '',
        guardianPhone: '',
        guardianEmail: '',
        preferredNotificationChannel: 'IN_APP',
        notificationEnabled: false,
        consentGiven: false,
      })
      setFeedback(t('guardianRemoved') || 'Guardian removed.')
      await loadGuardianData()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to remove guardian.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState message={t('loadingGuardian') || 'Loading guardian settings...'} />

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title={t('guardianSettings') || 'Guardian & Caregiver Settings'}
        subtitle={t('guardianSubtitle') || 'Designate a trusted family member or caregiver to receive follow-up reminders if repeated doses remain unconfirmed.'}
      />

      {/* Consent & Privacy Notice */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-xs text-blue-900 space-y-1">
        <p className="font-bold">🛡️ {t('guardianPrivacyTitle') || 'Privacy & Consent Protection'}</p>
        <p className="text-blue-800 leading-relaxed">
          {t('guardianConsentNotice') ||
            'Guardian notifications remain completely disabled until you explicitly enable them and provide consent. Notifications only send a generic follow-up message without exposing your medicine names or prescription details. You may revoke consent at any time.'}
        </p>
      </div>

      {feedback && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-3.5 text-xs font-semibold text-green-800">
          ✅ {feedback}
        </div>
      )}

      {error && (
        <ErrorState message={error} onRetry={loadGuardianData} />
      )}

      {/* Guardian Form */}
      <form onSubmit={handleSaveGuardian} className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-gray-900">
          {guardian ? (t('editGuardianDetails') || 'Update Guardian Details') : (t('addGuardianDetails') || 'Add Guardian Details')}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              {t('guardianName') || 'Guardian Full Name'} *
            </label>
            <input
              type="text"
              required
              value={form.guardianName}
              onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
              placeholder="e.g., Ramesh Kumar"
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              {t('guardianPhone') || 'Mobile Number'} *
            </label>
            <input
              type="tel"
              required
              value={form.guardianPhone}
              onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
              placeholder="+919876543210"
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              {t('guardianEmail') || 'Email Address (Optional)'}
            </label>
            <input
              type="email"
              value={form.guardianEmail}
              onChange={(e) => setForm({ ...form, guardianEmail: e.target.value })}
              placeholder="guardian@example.com"
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              {t('preferredChannel') || 'Preferred Notification Channel'}
            </label>
            <select
              value={form.preferredNotificationChannel}
              onChange={(e) => setForm({ ...form, preferredNotificationChannel: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
            >
              <option value="IN_APP">{t('channelInApp') || 'In-App Notification'}</option>
              <option value="EMAIL">{t('channelEmail') || 'Email Notification'}</option>
              <option value="SMS">{t('channelSms') || 'SMS Notification'}</option>
            </select>
          </div>
        </div>

        {/* Explicit Consent & Enable Controls */}
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={form.consentGiven}
              onChange={(e) => {
                const checked = e.target.checked
                setForm({
                  ...form,
                  consentGiven: checked,
                  notificationEnabled: checked ? form.notificationEnabled : false,
                })
              }}
              className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600"
            />
            <span className="text-xs text-gray-800 leading-relaxed">
              <strong>{t('explicitConsentLabel') || 'Explicit Consent:'}</strong>{' '}
              {t('explicitConsentText') ||
                'I explicitly consent to sending generic medication follow-up notifications to this guardian when my scheduled doses remain unconfirmed after repeated reminders.'}
            </span>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              disabled={!form.consentGiven}
              checked={form.notificationEnabled}
              onChange={(e) => setForm({ ...form, notificationEnabled: e.target.checked })}
              className="h-4 w-4 rounded border-gray-300 text-blue-600 disabled:opacity-40"
            />
            <span className="text-xs font-semibold text-gray-800">
              {t('enableGuardianNotifications') || 'Enable automated guardian follow-up notifications'}
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
          >
            {saving ? (t('saving') || 'Saving...') : (t('saveGuardian') || 'Save Guardian Settings')}
          </button>

          {guardian && (
            <div className="flex flex-wrap gap-2">
              {guardian.consentGiven && !guardian.consentRevokedAt ? (
                <button
                  type="button"
                  onClick={() => handleConsentToggle(false)}
                  disabled={saving}
                  className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold transition"
                >
                  {t('revokeConsent') || 'Revoke Consent'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleConsentToggle(true)}
                  disabled={saving}
                  className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold transition"
                >
                  {t('grantConsent') || 'Grant Consent & Enable'}
                </button>
              )}

              <button
                type="button"
                onClick={handleRemoveGuardian}
                disabled={saving}
                className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition"
              >
                {t('removeGuardian') || 'Remove Guardian'}
              </button>
            </div>
          )}
        </div>
      </form>

      {/* Guardian Notification History */}
      <div className="bg-white border border-gray-200 rounded-2xl p-6">
        <h3 className="text-sm font-bold text-gray-900 mb-3">
          📋 {t('guardianNotificationHistory') || 'Guardian Notification History'}
        </h3>
        {notifications.length === 0 ? (
          <p className="text-xs text-gray-500">
            {t('noGuardianNotifications') || 'No guardian follow-up notifications have been triggered.'}
          </p>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <div key={n._id} className="border border-gray-100 bg-gray-50 rounded-xl p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-900">{n.notificationChannel}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                      {n.notificationStatus}
                    </span>
                  </div>
                  <p className="text-gray-600 mt-1">{n.notificationMessage}</p>
                  {n.failureReason && (
                    <p className="text-[11px] text-amber-700 mt-0.5">{n.failureReason}</p>
                  )}
                </div>
                <div className="text-[11px] text-gray-500 whitespace-nowrap">
                  {new Date(n.sentAt || n.createdAt).toLocaleString('en-IN')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
