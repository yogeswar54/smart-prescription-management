import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'

export default function DoctorLogin() {
  const { login, logout } = useAuth()
  const { t } = useLanguage()
  const navigate = useNavigate()

  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.email.trim() || !form.password) {
      setError('Email and password are required.')
      return
    }

    try {
      setLoading(true)
      setError('')
      const user = await login(form.email.trim().toLowerCase(), form.password)
      if (user.role !== 'DOCTOR') {
        await logout()
        setError('This login portal is for Doctor accounts only. Please use the standard login page.')
        return
      }
      navigate('/doctor/dashboard', { replace: true })
    } catch (err) {
      setError(err?.response?.data?.message || 'Doctor login failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-50 to-blue-100 flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-lg w-full max-w-md p-8">
        <div className="text-center mb-6">
          <div className="inline-flex w-14 h-14 bg-teal-600 rounded-2xl items-center justify-center mb-3 text-white text-2xl">
            🩺
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{t('doctorLoginTitle') || 'Doctor Portal Sign In'}</h1>
          <p className="text-xs text-gray-500 mt-1">
            {t('doctorLoginSubtitle') || 'Sign in with your approved MediScript AI practitioner account'}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Email Address</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm"
              placeholder="doctor@hospital.org"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm rounded-xl transition disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In to Doctor Portal'}
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-gray-500 space-y-2">
          <p>
            New practitioner?{' '}
            <Link to="/auth/register/doctor" className="text-teal-700 font-semibold hover:underline">
              Register as a Doctor
            </Link>
          </p>
          <p>
            <Link to="/auth/login" className="text-blue-600 hover:underline">
              ← Back to General Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
