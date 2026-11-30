import { useState, useEffect, useCallback } from 'react'
import { doctorService } from '../../services/doctorService'
import { useLanguage } from '../../context/LanguageContext'
import PageHeader from '../../components/common/PageHeader'
import LoadingState from '../../components/common/LoadingState'

export default function DoctorProfile() {
  const { t } = useLanguage()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [profile, setProfile] = useState(null)
  const [form, setForm] = useState({
    name: '',
    phone: '',
    qualification: '',
    specialization: '',
    yearsOfExperience: 0,
    hospitalName: '',
    hospitalAddress: '',
  })

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true)
      const res = await doctorService.getProfile()
      const { user, profile: p } = res.data.data
      setProfile(p)
      setForm({
        name: user.name || '',
        phone: user.phone || '',
        qualification: p.qualification || '',
        specialization: p.specialization || '',
        yearsOfExperience: p.yearsOfExperience || 0,
        hospitalName: p.hospitalName || '',
        hospitalAddress: p.hospitalAddress || '',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProfile()
  }, [loadProfile])

  async function handleSave(e) {
    e.preventDefault()
    try {
      setSaving(true)
      setFeedback('')
      setError('')
      await doctorService.updateProfile({
        ...form,
        yearsOfExperience: Number(form.yearsOfExperience),
      })
      setFeedback('Profile updated successfully.')
      await loadProfile()
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not update profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState message="Loading doctor profile..." />

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageHeader
        title={t('doctorProfile') || 'Doctor Profile'}
        subtitle={`Medical Reg. No: ${profile?.medicalRegistrationNumber || ''} · Status: ${profile?.approvalStatus || ''}`}
      />

      {feedback && <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs font-semibold text-green-800">✅ {feedback}</div>}
      {error && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-700">⚠️ {error}</div>}

      <form onSubmit={handleSave} className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Qualification</label>
            <input value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Specialization</label>
            <input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Experience (Years)</label>
            <input type="number" min="0" value={form.yearsOfExperience} onChange={(e) => setForm({ ...form, yearsOfExperience: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Hospital / Clinic</label>
            <input value={form.hospitalName} onChange={(e) => setForm({ ...form, hospitalName: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Clinic Address</label>
          <input value={form.hospitalAddress} onChange={(e) => setForm({ ...form, hospitalAddress: e.target.value })} className="w-full px-3 py-2 border border-gray-300 rounded-xl text-sm" />
        </div>
        <button type="submit" disabled={saving} className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold">
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  )
}
