import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../context/AuthContext'
import { pharmacyOrderService } from '../../services/pharmacyOrderService'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'

export default function PharmacyProfile() {
  const { user } = useAuth()
  const [profile, setProfile] = useState(null)
  const [userInfo, setUserInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    contactPersonName: '',
    phone: '',
    address: '',
    city: '',
    pinCode: '',
    operatingHours: '',
    deliveryAvailable: false,
    serviceableAreasText: '',
  })

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true)
      const res = await pharmacyOrderService.getPharmacyProfile()
      const d = res.data?.data
      setUserInfo(d?.user || user)
      setProfile(d?.profile || null)
      if (d?.profile) {
        setForm({
          contactPersonName: d.profile.contactPersonName || '',
          phone: d.profile.phone || d.user?.phone || '',
          address: d.profile.address || '',
          city: d.profile.city || '',
          pinCode: d.profile.pinCode || '',
          operatingHours: d.profile.operatingHours || '',
          deliveryAvailable: Boolean(d.profile.deliveryAvailable),
          serviceableAreasText: (d.profile.serviceableAreas || []).join(', '),
        })
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load pharmacy profile.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  async function handleSave(e) {
    e.preventDefault()
    setError('')
    setFeedback('')
    try {
      setSaving(true)
      const serviceableAreas = form.serviceableAreasText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)

      await pharmacyOrderService.updatePharmacyProfile({
        contactPersonName: form.contactPersonName,
        phone: form.phone,
        address: form.address,
        city: form.city,
        pinCode: form.pinCode,
        operatingHours: form.operatingHours,
        deliveryAvailable: form.deliveryAvailable,
        serviceableAreas,
      })
      setFeedback('Pharmacy profile updated successfully.')
      await loadProfile()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState message="Loading pharmacy profile..." />

  return (
    <div className="max-w-3xl space-y-6 animate-in fade-in duration-300">
      <PageHeader
        title="Pharmacy Profile"
        subtitle="Manage operational details, delivery availability, and serviceable areas. Verification and license status are controlled by Admin."
      />

      {feedback && (
        <div className="p-3.5 rounded-xl bg-green-50 border border-green-200 text-xs font-semibold text-green-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6 space-y-6">
        <div className="flex items-center gap-4 pb-5 border-b border-gray-100">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-teal-600 to-cyan-600 text-white font-extrabold text-2xl flex items-center justify-center shadow-xs">
            🏥
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">{profile?.pharmacyName || userInfo?.name}</h3>
            <p className="text-xs text-gray-500">{userInfo?.email}</p>
            <div className="flex items-center gap-2 mt-1">
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                  userInfo?.accountStatus === 'ACTIVE'
                    ? 'bg-green-50 text-green-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                Status: {userInfo?.accountStatus || 'PENDING_APPROVAL'}
              </span>
              {profile?.licenseNumber && (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700">
                  License: {profile.licenseNumber}
                </span>
              )}
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-gray-700 mb-1">Authorized Contact Name</label>
              <input
                type="text"
                value={form.contactPersonName}
                onChange={(e) => setForm({ ...form, contactPersonName: e.target.value })}
                required
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1">Phone Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-gray-700 mb-1">Pharmacy Address</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                required
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1">City</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1">PIN Code</label>
              <input
                type="text"
                value={form.pinCode}
                onChange={(e) => setForm({ ...form, pinCode: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block font-bold text-gray-700 mb-1">Operating Hours</label>
              <input
                type="text"
                value={form.operatingHours}
                onChange={(e) => setForm({ ...form, operatingHours: e.target.value })}
                placeholder="e.g., 8:00 AM - 10:00 PM"
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 font-bold text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.deliveryAvailable}
                  onChange={(e) => setForm({ ...form, deliveryAvailable: e.target.checked })}
                  className="rounded border-gray-300 text-teal-600 focus:ring-teal-500"
                />
                <span>Home Delivery Available</span>
              </label>
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-gray-700 mb-1">
                Serviceable Delivery Areas / PIN Codes (comma-separated)
              </label>
              <input
                type="text"
                value={form.serviceableAreasText}
                onChange={(e) => setForm({ ...form, serviceableAreasText: e.target.value })}
                placeholder="e.g., 500001, 500002, Banjara Hills"
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-teal-600 text-white font-bold hover:bg-teal-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Operational Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
